from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from agrigani_core.api.views import DiagnosisViewSet
from agrigani_core.core.models import (
    Diagnosis,
    DiagnosisVendor,
    Disease,
    Farmer,
    Product,
    Treatment,
    Vendor,
    VendorInquiry,
    VendorProduct,
)


class MarketplaceApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.disease = Disease.objects.create(
            name='Test leaf spot',
            category='CROP',
            description='Test disease',
            symptoms='Leaf spots',
        )
        self.other_disease = Disease.objects.create(
            name='Other disease',
            category='CROP',
            description='Other disease',
            symptoms='Other symptoms',
        )
        self.treatment = Treatment.objects.create(
            disease=self.disease,
            medicine_name='Test fungicide',
            active_ingredient='Copper',
            dosage='Use label rate',
            application_method='Foliar spray',
            frequency='Weekly',
            duration='Two weeks',
        )
        self.product = Product.objects.create(
            name='Copper Test 1kg',
            category='FUNGICIDE',
            active_ingredient='Copper',
        )
        self.product.treatments.add(self.treatment)
        self.verified_vendor = Vendor.objects.create(
            name='Verified Agro Dealer',
            vendor_type='AGRO_DEALER',
            phone_number='08000000001',
            address='Kaduna market',
            location='Kaduna',
            region_code='NG-KD',
            is_verified=True,
            rating=Decimal('4.50'),
        )
        self.unverified_vendor = Vendor.objects.create(
            name='Unverified Dealer',
            vendor_type='AGRO_DEALER',
            phone_number='08000000002',
            address='Kaduna market',
            location='Kaduna',
            region_code='NG-KD',
            is_verified=False,
        )
        self.listing = VendorProduct.objects.create(
            vendor=self.verified_vendor,
            product=self.product,
            price=Decimal('4500.00'),
            package_size='1 kg',
            in_stock=True,
            stock_quantity=5,
        )

    def test_public_vendor_api_is_read_only_and_hides_unverified_vendors(self):
        response = self.client.get(reverse('vendor-list'))
        self.assertEqual(response.status_code, 200)
        names = [vendor['name'] for vendor in response.data['results']]
        self.assertEqual(names, ['Verified Agro Dealer'])

        response = self.client.post(
            reverse('vendor-list'),
            {'name': 'Unauthorized vendor'},
            format='json',
        )
        self.assertEqual(response.status_code, 405)

    def test_product_and_inventory_apis_are_read_only(self):
        product_response = self.client.get(reverse('product-list'))
        self.assertEqual(product_response.status_code, 200)
        self.assertEqual(product_response.data['results'][0]['name'], 'Copper Test 1kg')

        listing_response = self.client.get(
            reverse('vendor-product-list'),
            {'disease': self.disease.name, 'region_code': 'NG-KD'},
        )
        self.assertEqual(listing_response.status_code, 200)
        self.assertEqual(len(listing_response.data['results']), 1)
        self.assertEqual(
            listing_response.data['results'][0]['vendor_name'],
            'Verified Agro Dealer',
        )

        self.assertEqual(
            self.client.post(reverse('product-list'), {}, format='json').status_code,
            405,
        )
        self.assertEqual(
            self.client.post(reverse('vendor-product-list'), {}, format='json').status_code,
            405,
        )

    def test_disease_api_is_public_read_only(self):
        list_response = self.client.get(reverse('disease-list'))
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(len(list_response.data['results']), 2)

        detail_response = self.client.get(reverse('disease-detail', args=[self.disease.id]))
        self.assertEqual(detail_response.status_code, 200)
        self.assertEqual(detail_response.data['name'], self.disease.name)

        treatments_response = self.client.get(
            reverse('disease-treatments', args=[self.disease.id])
        )
        self.assertEqual(treatments_response.status_code, 200)
        self.assertEqual(len(treatments_response.data), 1)

        self.assertEqual(
            self.client.post(
                reverse('disease-list'),
                {'name': 'Injected Disease', 'description': 'x', 'symptoms': 'y'},
                format='json',
            ).status_code,
            405,
        )
        self.assertEqual(
            self.client.patch(
                reverse('disease-detail', args=[self.disease.id]),
                {'name': 'Tampered'},
                format='json',
            ).status_code,
            405,
        )
        self.assertEqual(
            self.client.delete(reverse('disease-detail', args=[self.disease.id])).status_code,
            405,
        )

    def test_vendor_disease_filter_requires_relevant_in_stock_inventory(self):
        response = self.client.get(reverse('vendor-list'), {'disease': self.disease.name})
        self.assertEqual(len(response.data['results']), 1)

        self.listing.in_stock = False
        self.listing.save(update_fields=['in_stock'])
        response = self.client.get(reverse('vendor-list'), {'disease': self.disease.name})
        self.assertEqual(response.data['results'], [])

    def test_diagnosis_recommendation_persists_only_matching_inventory(self):
        user = get_user_model().objects.create_user('market-test', password='password')
        farmer = Farmer.objects.create(
            user=user,
            full_name='Test Farmer',
            phone_number='08000000003',
            location='Kaduna',
            region_code='NG-KD',
        )
        diagnosis = Diagnosis.objects.create(
            farmer=farmer,
            disease=self.disease,
            image_url='http://example.com/leaf.jpg',
            confidence_score=Decimal('91.00'),
            region_code='NG-KD',
        )

        DiagnosisViewSet()._recommend_vendors(diagnosis, 'NG-KD')

        recommendation = DiagnosisVendor.objects.get(diagnosis=diagnosis)
        self.assertEqual(recommendation.vendor, self.verified_vendor)
        self.assertEqual(list(recommendation.matched_products.all()), [self.listing])

        other_product = Product.objects.create(name='Unrelated product')
        other_treatment = Treatment.objects.create(
            disease=self.other_disease,
            medicine_name='Other treatment',
            dosage='Use label rate',
            application_method='Foliar spray',
            frequency='Weekly',
            duration='One week',
        )
        other_product.treatments.add(other_treatment)
        VendorProduct.objects.create(
            vendor=self.verified_vendor,
            product=other_product,
            price=Decimal('2000.00'),
            in_stock=True,
        )
        self.assertEqual(recommendation.matched_products.count(), 1)


    def test_diagnosis_recommendation_ranks_by_gps_distance(self):
        self.verified_vendor.latitude = Decimal('10.620000')
        self.verified_vendor.longitude = Decimal('7.520000')
        self.verified_vendor.rating = Decimal('4.90')
        self.verified_vendor.save(update_fields=['latitude', 'longitude', 'rating'])

        closer_vendor = Vendor.objects.create(
            name='Closer Kaduna Dealer',
            vendor_type='AGRO_DEALER',
            phone_number='08000000009',
            address='Near Farm Road',
            location='Kaduna',
            region_code='NG-KD',
            latitude=Decimal('10.525000'),
            longitude=Decimal('7.440000'),
            is_verified=True,
            rating=Decimal('4.10'),
        )
        VendorProduct.objects.create(
            vendor=closer_vendor,
            product=self.product,
            price=Decimal('4300.00'),
            in_stock=True,
        )

        user = get_user_model().objects.create_user('geo-test', password='password')
        farmer = Farmer.objects.create(
            user=user,
            full_name='Geo Farmer',
            phone_number='08000000010',
            location='Kaduna',
            region_code='NG-KD',
        )
        diagnosis = Diagnosis.objects.create(
            farmer=farmer,
            disease=self.disease,
            image_url='http://example.com/leaf.jpg',
            confidence_score=Decimal('92.00'),
            region_code='NG-KD',
            latitude=Decimal('10.523100'),
            longitude=Decimal('7.438300'),
        )

        DiagnosisViewSet()._recommend_vendors(diagnosis, 'NG-KD')

        recs = list(DiagnosisVendor.objects.filter(diagnosis=diagnosis).order_by('distance_km'))
        self.assertEqual(len(recs), 2)
        self.assertEqual(recs[0].vendor, closer_vendor)
        self.assertEqual(recs[1].vendor, self.verified_vendor)
        self.assertIsNotNone(recs[0].distance_km)
        self.assertLess(recs[0].distance_km, recs[1].distance_km)

    def test_vendor_inquiry_tracking_and_admin_summary(self):
        # Anonymous directory click succeeds for verified vendor
        anon_res = self.client.post(
            reverse('vendor-inquiry-list'),
            {
                'vendor_id': self.verified_vendor.id,
                'product_id': self.product.id,
                'channel': 'WHATSAPP',
                'source': 'DIRECTORY',
            },
            format='json',
        )
        self.assertEqual(anon_res.status_code, 201)
        self.assertEqual(VendorInquiry.objects.count(), 1)

        # Unverified vendor is rejected
        bad_res = self.client.post(
            reverse('vendor-inquiry-list'),
            {'vendor_id': self.unverified_vendor.id, 'channel': 'CALL'},
            format='json',
        )
        self.assertEqual(bad_res.status_code, 400)

        # Summary endpoint is blocked for anonymous and regular users
        self.assertIn(self.client.get(reverse('vendor-inquiry-summary')).status_code, (401, 403))

        staff = get_user_model().objects.create_user(
            'admin-lead', password='password123', is_staff=True
        )
        login_res = self.client.post(
            reverse('login'),
            {'username': 'admin-lead', 'password': 'password123'},
            format='json',
        )
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + login_res.data['token'])
        summary = self.client.get(reverse('vendor-inquiry-summary'))
        self.assertEqual(summary.status_code, 200)
        self.assertEqual(summary.data['total_inquiries'], 1)
        self.assertEqual(summary.data['by_channel'], [{'channel': 'WHATSAPP', 'count': 1}])
        self.assertEqual(summary.data['by_vendor'][0]['vendor_name'], 'Verified Agro Dealer')
