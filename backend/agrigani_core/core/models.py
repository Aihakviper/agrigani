"""
Database models for AgriGani Core application.
"""

from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator
from django.utils import timezone


class Farmer(models.Model):
    """
    Represents a farmer using the AgriGani platform.
    """
    GENDER_CHOICES = [
        ('M', 'Male'),
        ('F', 'Female'),
        ('O', 'Other'),
    ]

    full_name = models.CharField(max_length=255)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='farmers',
        blank=True,
        null=True,
        help_text="Account that owns this farmer profile"
    )
    phone_number = models.CharField(max_length=20, unique=True)
    email = models.EmailField(blank=True, null=True)
    location = models.CharField(max_length=255, help_text="Village, LGA, State")
    region_code = models.CharField(max_length=50, help_text="e.g., NG-KD (Kaduna), NG-KN (Kano)")
    gender = models.CharField(max_length=1, choices=GENDER_CHOICES, blank=True)
    farm_size_hectares = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        blank=True,
        null=True,
        help_text="Farm size in hectares"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'farmers'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['phone_number']),
            models.Index(fields=['region_code']),
        ]

    def __str__(self):
        return f"{self.full_name} ({self.phone_number})"


class Disease(models.Model):
    """
    Represents a crop or livestock disease.
    """
    CATEGORY_CHOICES = [
        ('CROP', 'Crop Disease'),
        ('LIVESTOCK', 'Livestock Disease'),
    ]

    name = models.CharField(max_length=255, unique=True)
    scientific_name = models.CharField(max_length=255, blank=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='CROP')
    description = models.TextField()
    symptoms = models.TextField(help_text="Common symptoms of the disease")
    causes = models.TextField(blank=True, help_text="What causes this disease")
    prevention_tips = models.TextField(blank=True)
    severity_level = models.IntegerField(
        default=3,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="1=Low, 5=Critical"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'diseases'
        ordering = ['name']
        indexes = [
            models.Index(fields=['category']),
            models.Index(fields=['name']),
        ]

    def __str__(self):
        return f"{self.name} ({self.category})"


class Treatment(models.Model):
    """
    Treatment recommendations for a specific disease.
    """
    disease = models.ForeignKey(Disease, on_delete=models.CASCADE, related_name='treatments')
    medicine_name = models.CharField(max_length=255)
    active_ingredient = models.CharField(max_length=255, blank=True)
    dosage = models.TextField(help_text="Recommended dosage")
    application_method = models.TextField(help_text="How to apply the treatment")
    frequency = models.CharField(max_length=255, help_text="e.g., 'Every 7 days'")
    duration = models.CharField(max_length=255, help_text="e.g., '3 weeks'")
    precautions = models.TextField(blank=True)
    effectiveness_rating = models.IntegerField(
        default=3,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="1=Low, 5=Highly Effective"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'treatments'
        ordering = ['-effectiveness_rating']

    def __str__(self):
        return f"{self.medicine_name} for {self.disease.name}"


class Vendor(models.Model):
    """
    Agro-medicine vendors and veterinary clinics.
    """
    VENDOR_TYPE_CHOICES = [
        ('AGRO_DEALER', 'Agricultural Input Dealer'),
        ('VET_CLINIC', 'Veterinary Clinic'),
        ('PHARMACY', 'Agricultural Pharmacy'),
    ]

    name = models.CharField(max_length=255)
    vendor_type = models.CharField(max_length=20, choices=VENDOR_TYPE_CHOICES)
    phone_number = models.CharField(max_length=20)
    email = models.EmailField(blank=True, null=True)
    address = models.TextField()
    location = models.CharField(max_length=255, help_text="Village, LGA, State")
    region_code = models.CharField(max_length=50, help_text="e.g., NG-KD")
    latitude = models.DecimalField(max_digits=9, decimal_places=6, blank=True, null=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, blank=True, null=True)
    is_verified = models.BooleanField(default=False)
    rating = models.DecimalField(
        max_digits=3,
        decimal_places=2,
        blank=True,
        null=True,
        validators=[MinValueValidator(0.0), MaxValueValidator(5.0)]
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'vendors'
        ordering = ['-is_verified', '-rating']
        indexes = [
            models.Index(fields=['region_code']),
            models.Index(fields=['vendor_type']),
        ]

    def __str__(self):
        return f"{self.name} ({self.vendor_type})"


class Product(models.Model):
    """A treatment product that can be stocked by one or more vendors."""

    CATEGORY_CHOICES = [
        ('FUNGICIDE', 'Fungicide'),
        ('INSECTICIDE', 'Insecticide'),
        ('MITICIDE', 'Miticide'),
        ('BIOCONTROL', 'Biological Control'),
        ('VET_MEDICINE', 'Veterinary Medicine'),
        ('VACCINE', 'Vaccine'),
        ('SUPPLEMENT', 'Electrolyte / Supplement'),
        ('OTHER', 'Other'),
    ]

    name = models.CharField(max_length=255, unique=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='OTHER')
    active_ingredient = models.CharField(max_length=255, blank=True)
    description = models.TextField(blank=True)
    treatments = models.ManyToManyField(
        Treatment,
        related_name='products',
        blank=True,
        help_text="Treatment recommendations this product can fulfil",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'products'
        ordering = ['name']
        indexes = [models.Index(fields=['category', 'is_active'])]

    def __str__(self):
        return self.name


class VendorProduct(models.Model):
    """Vendor-specific price and availability for a treatment product."""

    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='inventory')
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='vendor_listings')
    price = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    currency = models.CharField(max_length=3, default='NGN')
    package_size = models.CharField(max_length=100, blank=True)
    in_stock = models.BooleanField(default=True)
    stock_quantity = models.PositiveIntegerField(blank=True, null=True)
    offers_delivery = models.BooleanField(default=False)
    last_price_update = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'vendor_products'
        ordering = ['price', '-in_stock']
        constraints = [
            models.UniqueConstraint(fields=['vendor', 'product'], name='unique_vendor_product'),
        ]
        indexes = [
            models.Index(fields=['vendor', 'in_stock']),
            models.Index(fields=['product', 'in_stock']),
        ]

    def __str__(self):
        return f"{self.product.name} at {self.vendor.name}"


class Diagnosis(models.Model):
    """
    Stores each diagnosis event (crop photo scan or livestock symptom triage).
    """
    DIAGNOSIS_TYPE_CHOICES = [
        ('CROP', 'Crop Photo'),
        ('POULTRY', 'Poultry Triage'),
    ]

    farmer = models.ForeignKey(Farmer, on_delete=models.CASCADE, related_name='diagnoses')
    disease = models.ForeignKey(Disease, on_delete=models.SET_NULL, null=True, related_name='diagnoses')
    diagnosis_type = models.CharField(
        max_length=20,
        choices=DIAGNOSIS_TYPE_CHOICES,
        default='CROP',
    )
    image_url = models.URLField(max_length=500, blank=True, default='')
    symptoms_data = models.JSONField(
        blank=True,
        null=True,
        help_text="Structured symptom checklist for livestock triage",
    )
    confidence_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[MinValueValidator(0.0), MaxValueValidator(100.0)],
        help_text="ML model confidence (0-100)"
    )
    location = models.CharField(max_length=255, blank=True)
    region_code = models.CharField(max_length=50, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, blank=True, null=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, blank=True, null=True)
    ml_model_version = models.CharField(max_length=50, default='v1.0')
    raw_ml_response = models.JSONField(blank=True, null=True, help_text="Full ML service response")
    FEEDBACK_CHOICES = [
        ('CONFIRMED', 'Confirmed Accurate'),
        ('INCORRECT', 'Reported Incorrect'),
        ('UNCERTAIN', 'Needs Review'),
    ]

    notes = models.TextField(blank=True)
    feedback_status = models.CharField(
        max_length=20,
        choices=FEEDBACK_CHOICES,
        blank=True,
        default='',
        help_text="Field confirmation from farmer or extension agent",
    )
    feedback_notes = models.TextField(blank=True, default='')
    feedback_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'diagnoses'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['farmer', '-created_at']),
            models.Index(fields=['disease']),
            models.Index(fields=['region_code']),
            models.Index(fields=['created_at']),
        ]

    def __str__(self):
        return f"Diagnosis #{self.id} - {self.disease.name if self.disease else 'Unknown'} ({self.confidence_score}%)"


class DiagnosisVendor(models.Model):
    """
    Links vendors recommended for a specific diagnosis.
    """
    diagnosis = models.ForeignKey(Diagnosis, on_delete=models.CASCADE, related_name='recommended_vendors')
    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE)
    matched_products = models.ManyToManyField(
        VendorProduct,
        related_name='diagnosis_matches',
        blank=True,
    )
    distance_km = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        blank=True,
        null=True,
        help_text="Distance from farmer to vendor"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'diagnosis_vendors'
        unique_together = ['diagnosis', 'vendor']
        ordering = ['distance_km']

    def __str__(self):
        return f"Diagnosis #{self.diagnosis.id} -> {self.vendor.name}"



class VendorInquiry(models.Model):
    """Tracks farmer/agent lead clicks (WhatsApp, Call, Directions) to verified vendors."""

    CHANNEL_CHOICES = [
        ('WHATSAPP', 'WhatsApp'),
        ('CALL', 'Phone Call'),
        ('DIRECTIONS', 'Directions'),
    ]
    SOURCE_CHOICES = [
        ('DIAGNOSIS', 'Diagnosis Result'),
        ('DIRECTORY', 'Vendor Directory'),
    ]

    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE, related_name='inquiries')
    diagnosis = models.ForeignKey(
        Diagnosis,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='inquiries',
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='inquiries',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='vendor_inquiries',
    )
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES, default='WHATSAPP')
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default='DIAGNOSIS')
    region_code = models.CharField(max_length=50, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'vendor_inquiries'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['vendor', '-created_at']),
            models.Index(fields=['channel', '-created_at']),
            models.Index(fields=['region_code', '-created_at']),
        ]

    def __str__(self):
        return f"{self.channel} -> {self.vendor.name} ({self.created_at:%Y-%m-%d})"
