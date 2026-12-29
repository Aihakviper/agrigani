"""
API Views for AgriGani Core.
"""

from decimal import Decimal
import logging
from datetime import datetime, timedelta, timezone

from rest_framework import mixins, viewsets, status
from rest_framework.decorators import action, api_view
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone as dj_timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django.utils.dateparse import parse_date
import jwt

from agrigani_core.core.models import (
    Diagnosis, DiagnosisVendor, Disease, Farmer, Product, Treatment,
    Vendor, VendorInquiry, VendorProduct,
)
from .serializers import (
    FarmerSerializer, DiseaseSerializer, DiseaseListSerializer,
    TreatmentSerializer, VendorSerializer, DiagnosisSerializer,
    DiagnosisListSerializer, DiagnosisCreateSerializer, DiagnosisFeedbackSerializer,
    LoginSerializer, PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer, PoultryTriageSerializer, ProductSerializer, RegisterSerializer,
    UserSerializer, VendorInquiryCreateSerializer, VendorInquirySerializer,
    VendorProductSerializer,
)
from .authentication import JWTAuthentication
from .crop_catalog import get_canonical_crop_class_name, get_crop_catalog_entry
from .geo import haversine_km
from .poultry_catalog import evaluate_poultry_triage, get_poultry_catalog_entry
from .storage_service import ObjectStorageService
from .ml_service import MLRejectedImageError, MLServiceClient, MockMLServiceClient


logger = logging.getLogger(__name__)
User = get_user_model()


def _build_token(user):
    now = datetime.now(timezone.utc)
    return jwt.encode({
        'user_id': user.id,
        'username': user.username,
        'iat': now,
        'exp': now + timedelta(hours=12),
    }, settings.SECRET_KEY, algorithm='HS256')


@api_view(['GET'])
def health_check(request):
    """Simple API health endpoint for deployment and frontend checks."""
    ml_client = MLServiceClient()

    return Response({
        'status': 'ok',
        'api': 'agrigani-core',
        'ml_service_available': ml_client.health_check(),
    })


@api_view(['POST'])
def register(request):
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    return Response({
        'token': _build_token(user),
        'user': UserSerializer(user).data,
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
def login(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.validated_data['user']
    return Response({
        'token': _build_token(user),
        'user': UserSerializer(user).data,
    })


@api_view(['POST'])
def password_reset_request(request):
    serializer = PasswordResetRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.validated_data.get('user')

    response = {
        'detail': 'If an account matches that username or email, a reset link has been generated.'
    }

    if user:
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        reset_url = request.build_absolute_uri(
            f"/reset-password.html?uid={uid}&token={token}"
        )
        logger.info("Password reset token generated for user %s: %s", user.username, reset_url)

        if settings.DEBUG:
            response.update({
                'uid': uid,
                'token': token,
                'reset_url': reset_url,
            })

    return Response(response)


@api_view(['POST'])
def password_reset_confirm(request):
    serializer = PasswordResetConfirmSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    return Response({
        'detail': 'Password has been reset successfully.',
        'token': _build_token(user),
        'user': UserSerializer(user).data,
    })


@api_view(['GET'])
def me(request):
    auth = JWTAuthentication().authenticate(request)
    if not auth:
        return Response({'detail': 'Authentication credentials were not provided.'}, status=status.HTTP_401_UNAUTHORIZED)

    user, _ = auth
    return Response(UserSerializer(user).data)


class FarmerViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing farmers.
    
    Endpoints:
    - GET /api/v1/farmers/ - List all farmers
    - POST /api/v1/farmers/ - Create a new farmer
    - GET /api/v1/farmers/{id}/ - Retrieve a farmer
    - PUT/PATCH /api/v1/farmers/{id}/ - Update a farmer
    - DELETE /api/v1/farmers/{id}/ - Delete a farmer
    """
    queryset = Farmer.objects.all()
    serializer_class = FarmerSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        """Filter farmers by region_code if provided."""
        queryset = super().get_queryset().filter(user=self.request.user)
        region_code = self.request.query_params.get('region_code')
        
        if region_code:
            queryset = queryset.filter(region_code=region_code)

        return queryset

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class DiseaseViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for managing diseases.
    
    Endpoints:
    - GET /api/v1/diseases/ - List all diseases
    - POST /api/v1/diseases/ - Create a new disease
    - GET /api/v1/diseases/{id}/ - Retrieve a disease with treatments
    - PUT/PATCH /api/v1/diseases/{id}/ - Update a disease
    - DELETE /api/v1/diseases/{id}/ - Delete a disease
    """
    queryset = Disease.objects.all()
    permission_classes = [AllowAny]
    
    def get_serializer_class(self):
        """Use lightweight serializer for list view."""
        if self.action == 'list':
            return DiseaseListSerializer
        return DiseaseSerializer
    
    def get_queryset(self):
        """Filter diseases by category if provided."""
        queryset = super().get_queryset().prefetch_related('treatments')
        category = self.request.query_params.get('category')
        
        if category:
            queryset = queryset.filter(category=category.upper())
        
        return queryset
    
    @action(detail=True, methods=['get'])
    def treatments(self, request, pk=None):
        """Get all treatments for a specific disease."""
        disease = self.get_object()
        treatments = Treatment.objects.filter(disease=disease)
        serializer = TreatmentSerializer(treatments, many=True)
        return Response(serializer.data)


class VendorViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Public read-only directory of verified vendors and in-stock inventory.
    
    Endpoints:
    - GET /api/v1/vendors/ - List all vendors
    - GET /api/v1/vendors/{id}/ - Retrieve a vendor

    Vendor and inventory writes are managed through Django Admin.
    """
    queryset = Vendor.objects.filter(is_verified=True)
    serializer_class = VendorSerializer
    permission_classes = [AllowAny]
    
    def get_queryset(self):
        """
        Filter vendors by:
        - region_code
        - vendor_type
        - product
        - disease
        - offers_delivery
        """
        active_inventory = VendorProduct.objects.filter(
            in_stock=True,
            product__is_active=True,
        ).select_related('product').prefetch_related('product__treatments__disease')
        queryset = super().get_queryset().prefetch_related(
            Prefetch('inventory', queryset=active_inventory, to_attr='active_inventory')
        )
        
        region_code = self.request.query_params.get('region_code')
        vendor_type = self.request.query_params.get('vendor_type')
        product = self.request.query_params.get('product')
        disease = self.request.query_params.get('disease')
        offers_delivery = self.request.query_params.get('offers_delivery')
        
        if region_code:
            queryset = queryset.filter(region_code=region_code)
        
        if vendor_type:
            queryset = queryset.filter(vendor_type=vendor_type.upper())
        
        if product:
            queryset = queryset.filter(
                inventory__product__name__icontains=product,
                inventory__product__is_active=True,
                inventory__in_stock=True,
            )

        if disease:
            queryset = queryset.filter(
                inventory__product__treatments__disease__name__icontains=disease,
                inventory__product__is_active=True,
                inventory__in_stock=True,
            )

        if offers_delivery is not None:
            delivery = offers_delivery.lower() in ['true', '1', 'yes']
            queryset = queryset.filter(
                inventory__offers_delivery=delivery,
                inventory__product__is_active=True,
                inventory__in_stock=True,
            )

        return queryset.distinct()


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """Public read-only treatment-product catalogue."""
    serializer_class = ProductSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = Product.objects.filter(is_active=True).prefetch_related(
            'treatments__disease'
        )
        disease = self.request.query_params.get('disease')
        category = self.request.query_params.get('category')
        search = self.request.query_params.get('search')
        if disease:
            queryset = queryset.filter(treatments__disease__name__icontains=disease)
        if category:
            queryset = queryset.filter(category=category.upper())
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) | Q(active_ingredient__icontains=search)
            )
        return queryset.distinct()


class VendorProductViewSet(viewsets.ReadOnlyModelViewSet):
    """Public in-stock listings from verified vendors."""
    serializer_class = VendorProductSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = VendorProduct.objects.filter(
            vendor__is_verified=True,
            product__is_active=True,
            in_stock=True,
        ).select_related('vendor', 'product').prefetch_related(
            'product__treatments__disease'
        )
        region_code = self.request.query_params.get('region_code')
        disease = self.request.query_params.get('disease')
        product = self.request.query_params.get('product')
        if region_code:
            queryset = queryset.filter(vendor__region_code=region_code)
        if disease:
            queryset = queryset.filter(
                product__treatments__disease__name__icontains=disease
            )
        if product:
            queryset = queryset.filter(product__name__icontains=product)
        return queryset.distinct()


class DiagnosisViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing diagnoses.
    
    Main endpoint for disease diagnosis workflow:
    POST /api/v1/diagnoses/ - Submit image for diagnosis
    
    Other endpoints:
    - GET /api/v1/diagnoses/ - List all diagnoses
    - GET /api/v1/diagnoses/{id}/ - Retrieve a diagnosis
    """
    queryset = Diagnosis.objects.all()
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]
    
    def get_serializer_class(self):
        """Use appropriate serializer based on action."""
        if self.action == 'create':
            return DiagnosisCreateSerializer
        elif self.action == 'list':
            return DiagnosisListSerializer
        return DiagnosisSerializer

    
    def get_queryset(self):
        """
        Filter diagnoses by:
        - farmer_id
        - disease_id
        - disease_name
        - region_code
        - date range
        """
        queryset = super().get_queryset().filter(farmer__user=self.request.user)
        
        farmer_id = self.request.query_params.get('farmer_id')
        disease_id = self.request.query_params.get('disease_id')
        disease_name = self.request.query_params.get('disease_name')
        region_code = self.request.query_params.get('region_code')
        date_from = self.request.query_params.get('date_from')
        date_to = self.request.query_params.get('date_to')
        
        if farmer_id:
            queryset = queryset.filter(farmer_id=farmer_id)
        
        if disease_id:
            queryset = queryset.filter(disease_id=disease_id)

        if disease_name:
            queryset = queryset.filter(disease__name__icontains=disease_name)
        
        if region_code:
            queryset = queryset.filter(region_code=region_code)

        if date_from:
            parsed_from = parse_date(date_from)
            if parsed_from:
                queryset = queryset.filter(created_at__date__gte=parsed_from)

        if date_to:
            parsed_to = parse_date(date_to)
            if parsed_to:
                queryset = queryset.filter(created_at__date__lte=parsed_to)
        
        return queryset

    def perform_destroy(self, instance):
        image_url = instance.image_url
        instance.delete()
        if image_url:
            ObjectStorageService().delete_image(image_url)
    
    def create(self, request, *args, **kwargs):
        """
        Main diagnosis endpoint.
        
        Workflow:
        1. Validate request data
        2. Upload image to object storage
        3. Send image URL to ML service
        4. Save diagnosis to database
        5. Recommend nearby vendors
        6. Return full diagnosis result
        """
        # Validate request
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        validated_data = serializer.validated_data
        
        farmer = get_object_or_404(Farmer, id=validated_data['farmer_id'], user=request.user)
        storage_service = ObjectStorageService()
        image_url = None
        try:
            # Step 2: Upload image to object storage
            image_url = storage_service.upload_image(validated_data['image'])
            
            # Step 3: Call ML service for prediction
            ml_client = self._get_ml_client()
            ml_response = ml_client.predict_disease(
                image_url=image_url,
                farmer_location=validated_data.get('location', farmer.location),
                region_code=validated_data.get('region_code', farmer.region_code)
            )
            
            # Step 4: Find or create disease
            disease = self._get_or_create_disease(ml_response)
            
            # Step 5: Create diagnosis record
            diagnosis = Diagnosis.objects.create(
                farmer=farmer,
                disease=disease,
                image_url=image_url,
                confidence_score=ml_response.get('disease_confidence', 0) * 100,
                location=validated_data.get('location', farmer.location),
                region_code=validated_data.get('region_code', farmer.region_code),
                latitude=validated_data.get('latitude'),
                longitude=validated_data.get('longitude'),
                ml_model_version=ml_response.get('ml_model_version', 'v1.0'),
                raw_ml_response=ml_response,
                notes=validated_data.get('notes', '')
            )
            
            # Step 6: Recommend vendors
            self._recommend_vendors(diagnosis, validated_data.get('region_code', farmer.region_code))
            
            # Step 7: Return response
            response_serializer = DiagnosisSerializer(diagnosis)
            return Response(response_serializer.data, status=status.HTTP_201_CREATED)
            
        except MLRejectedImageError as exc:
            if image_url:
                storage_service.delete_image(image_url)
            logger.info("Diagnosis image rejected: %s", exc)
            return Response(
                {'error': str(exc)},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception:
            if image_url:
                storage_service.delete_image(image_url)
            logger.exception("Diagnosis creation failed")
            return Response(
                {'error': 'Diagnosis could not be completed. Please try again later.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def _get_ml_client(self):
        """Get ML service client, with optional mock fallback for local demos."""
        client = MLServiceClient()
        
        if not client.health_check():
            if getattr(settings, 'ENABLE_MOCK_ML_FALLBACK', False):
                return MockMLServiceClient()
            raise ValueError(
                "FastAPI ML service is not available. Start it on "
                f"{settings.FASTAPI_ML_SERVICE_URL} or set ENABLE_MOCK_ML_FALLBACK=True."
            )
        
        return client
    
    def _get_or_create_disease(self, ml_response):
        """Get existing disease or create a new one from ML response."""
        disease_name = ml_response.get('disease_name')
        
        if not disease_name:
            raise ValueError("ML service did not return a disease name")
        
        canonical_name = get_canonical_crop_class_name(disease_name) or disease_name
        catalog_entry = get_crop_catalog_entry(canonical_name)

        if catalog_entry:
            disease, _ = Disease.objects.update_or_create(
                name=canonical_name,
                defaults={
                    'scientific_name': catalog_entry.get('scientific_name', ''),
                    'category': 'CROP',
                    'description': catalog_entry['description'],
                    'symptoms': catalog_entry['symptoms'],
                    'causes': catalog_entry.get('causes', ''),
                    'prevention_tips': catalog_entry.get('prevention_tips', ''),
                    'severity_level': catalog_entry.get('severity_level', 3),
                }
            )

            for treatment_data in catalog_entry.get('treatments', []):
                Treatment.objects.update_or_create(
                    disease=disease,
                    medicine_name=treatment_data['medicine_name'],
                    defaults=treatment_data
                )
            return disease

        treatment_data = ml_response.get('treatment_recommendation', {})
        disease, _ = Disease.objects.get_or_create(
            name=disease_name,
            defaults={
                'category': 'CROP',
                'description': f"Auto-created from ML prediction: {disease_name}",
                'symptoms': "To be updated",
                'severity_level': 3
            }
        )

        if treatment_data:
            Treatment.objects.update_or_create(
                disease=disease,
                medicine_name=treatment_data.get('medicine', 'To be updated'),
                defaults={
                    'active_ingredient': treatment_data.get('active_ingredient', ''),
                    'dosage': treatment_data.get('dosage', 'Consult specialist'),
                    'application_method': treatment_data.get('application_method', 'As directed'),
                    'frequency': treatment_data.get('frequency', 'As needed'),
                    'duration': treatment_data.get('duration', 'As needed'),
                    'precautions': treatment_data.get('precautions', ''),
                    'effectiveness_rating': treatment_data.get('effectiveness_rating', 3),
                }
            )

        return disease
    
    def _recommend_vendors(self, diagnosis, region_code):
        """Link verified regional vendors carrying a relevant in-stock product, or verified vet clinics for livestock."""
        is_livestock = (
            diagnosis.diagnosis_type == 'POULTRY'
            or (diagnosis.disease and diagnosis.disease.category == 'LIVESTOCK')
        )

        if is_livestock:
            matched_qs = Vendor.objects.filter(
                region_code=region_code,
                is_verified=True,
                vendor_type__in=['VET_CLINIC', 'PHARMACY'],
                inventory__in_stock=True,
                inventory__product__is_active=True,
                inventory__product__treatments__disease=diagnosis.disease,
            ).distinct()
            candidates = list(matched_qs)
            # For viral outbreaks or regions without seeded vet stock, still refer verified vet clinics.
            if len(candidates) < 5:
                existing_ids = {v.id for v in candidates}
                extra_vets = Vendor.objects.filter(
                    region_code=region_code,
                    is_verified=True,
                    vendor_type__in=['VET_CLINIC', 'PHARMACY'],
                ).exclude(id__in=existing_ids)
                candidates.extend(extra_vets)
        else:
            candidates = list(
                Vendor.objects.filter(
                    region_code=region_code,
                    is_verified=True,
                    inventory__in_stock=True,
                    inventory__product__is_active=True,
                    inventory__product__treatments__disease=diagnosis.disease,
                ).distinct()
            )

        ranked = []
        has_diag_coords = diagnosis.latitude is not None and diagnosis.longitude is not None
        for vendor in candidates:
            dist = (
                haversine_km(
                    diagnosis.latitude,
                    diagnosis.longitude,
                    vendor.latitude,
                    vendor.longitude,
                )
                if has_diag_coords
                else None
            )
            ranked.append((vendor, dist))

        if has_diag_coords:
            ranked.sort(
                key=lambda item: (
                    item[1] is None,
                    item[1] if item[1] is not None else Decimal('999999'),
                    -(item[0].rating if item[0].rating is not None else Decimal('0')),
                    item[0].name,
                )
            )
        else:
            ranked.sort(
                key=lambda item: (
                    -(item[0].rating if item[0].rating is not None else Decimal('0')),
                    item[0].name,
                )
            )

        for vendor, dist in ranked[:5]:
            recommendation = DiagnosisVendor.objects.create(
                diagnosis=diagnosis,
                vendor=vendor,
                distance_km=dist,
            )
            matches = VendorProduct.objects.filter(
                vendor=vendor,
                in_stock=True,
                product__is_active=True,
                product__treatments__disease=diagnosis.disease,
            ).select_related('product').distinct().order_by('price')
            recommendation.matched_products.set(matches)
    
    @action(detail=False, methods=['get'])
    def statistics(self, request):
        """Get diagnosis statistics."""
        diagnoses = self.get_queryset()
        total_diagnoses = diagnoses.count()

        disease_rows = (
            diagnoses.filter(disease__isnull=False)
            .values('disease__name')
            .annotate(count=Count('id'))
            .order_by('-count', 'disease__name')
        )
        disease_stats = [
            {'disease': row['disease__name'], 'count': row['count']}
            for row in disease_rows
        ]

        recent_diagnoses = DiagnosisListSerializer(
            diagnoses.select_related('farmer', 'disease')[:5],
            many=True
        ).data

        return Response({
            'total_diagnoses': total_diagnoses,
            'disease_breakdown': disease_stats,
            'recent_diagnoses': recent_diagnoses
        })

    @action(detail=True, methods=['post'])
    def feedback(self, request, pk=None):
        """Record field accuracy feedback from the owner/agent for model improvement."""
        diagnosis = self.get_object()
        serializer = DiagnosisFeedbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        diagnosis.feedback_status = serializer.validated_data['feedback_status']
        diagnosis.feedback_notes = serializer.validated_data.get('feedback_notes', '').strip()
        diagnosis.feedback_at = dj_timezone.now()
        diagnosis.save(update_fields=['feedback_status', 'feedback_notes', 'feedback_at'])

        return Response({
            'id': diagnosis.id,
            'feedback_status': diagnosis.feedback_status,
            'feedback_notes': diagnosis.feedback_notes,
            'feedback_at': diagnosis.feedback_at,
        })

    @action(detail=False, methods=['post'], url_path='poultry-triage')
    def poultry_triage(self, request):
        """Run poultry symptom triage, save Diagnosis record, and attach nearby verified vet clinics."""
        serializer = PoultryTriageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        farmer = get_object_or_404(Farmer, id=validated['farmer_id'], user=request.user)
        triage = evaluate_poultry_triage(
            symptoms=validated['symptoms'],
            bird_type=validated['bird_type'],
            age_group=validated['age_group'],
            vaccinated=validated['vaccinated'],
        )
        disease = self._get_or_create_poultry_disease(triage['disease_name'])
        region_code = validated.get('region_code') or farmer.region_code
        location = validated.get('location') or farmer.location

        diagnosis = Diagnosis.objects.create(
            farmer=farmer,
            disease=disease,
            diagnosis_type='POULTRY',
            image_url='',
            symptoms_data=triage['triage_input'],
            confidence_score=triage['disease_confidence'] * 100,
            location=location,
            region_code=region_code,
            latitude=validated.get('latitude'),
            longitude=validated.get('longitude'),
            ml_model_version=triage['ml_model_version'],
            raw_ml_response=triage,
            notes=validated.get('notes', ''),
        )
        self._recommend_vendors(diagnosis, region_code)
        return Response(DiagnosisSerializer(diagnosis).data, status=status.HTTP_201_CREATED)

    def _get_or_create_poultry_disease(self, disease_name):
        entry = get_poultry_catalog_entry(disease_name)
        disease, _ = Disease.objects.update_or_create(
            name=disease_name,
            defaults={
                'scientific_name': entry.get('scientific_name', ''),
                'category': 'LIVESTOCK',
                'description': entry.get('description', disease_name),
                'symptoms': entry.get('symptoms', ''),
                'causes': entry.get('causes', ''),
                'prevention_tips': entry.get('prevention_tips', ''),
                'severity_level': entry.get('severity_level', 4),
            },
        )
        for treatment_data in entry.get('treatments', []):
            Treatment.objects.update_or_create(
                disease=disease,
                medicine_name=treatment_data['medicine_name'],
                defaults=treatment_data,
            )
        return disease



class VendorInquiryViewSet(mixins.CreateModelMixin, viewsets.GenericViewSet):
    """Logs farmer/agent WhatsApp, Call, and Directions lead clicks to verified vendors."""

    queryset = VendorInquiry.objects.select_related('vendor', 'product', 'diagnosis')
    authentication_classes = [JWTAuthentication]
    permission_classes = [AllowAny]

    def get_serializer_class(self):
        if self.action == 'create':
            return VendorInquiryCreateSerializer
        return VendorInquirySerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        vendor = data['vendor']
        diagnosis = data.get('diagnosis')
        user = request.user if request.user and request.user.is_authenticated else None

        inquiry = VendorInquiry.objects.create(
            vendor=vendor,
            diagnosis=diagnosis,
            product=data.get('product'),
            user=user,
            channel=data['channel'],
            source=data['source'],
            region_code=(diagnosis.region_code if diagnosis and diagnosis.region_code else vendor.region_code),
        )
        return Response(VendorInquirySerializer(inquiry).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'], permission_classes=[IsAdminUser])
    def summary(self, request):
        """Admin-only lead metrics grouped by channel and vendor."""
        qs = VendorInquiry.objects.all()
        region_code = request.query_params.get('region_code')
        if region_code:
            qs = qs.filter(region_code=region_code)

        by_channel = list(
            qs.values('channel').annotate(count=Count('id')).order_by('-count', 'channel')
        )
        by_vendor = list(
            qs.values('vendor_id', 'vendor__name', 'vendor__region_code')
            .annotate(count=Count('id'))
            .order_by('-count', 'vendor__name')[:25]
        )
        return Response({
            'total_inquiries': qs.count(),
            'by_channel': by_channel,
            'by_vendor': [
                {
                    'vendor_id': row['vendor_id'],
                    'vendor_name': row['vendor__name'],
                    'region_code': row['vendor__region_code'],
                    'count': row['count'],
                }
                for row in by_vendor
            ],
        })
