"""
Admin configuration for AgriGani Core models.
"""

from django.contrib import admin
from .models import (
    Diagnosis, DiagnosisVendor, Disease, Farmer, Product, Treatment,
    Vendor, VendorInquiry, VendorProduct,
)


@admin.register(Farmer)
class FarmerAdmin(admin.ModelAdmin):
    list_display = ['full_name', 'phone_number', 'location', 'region_code', 'created_at']
    list_filter = ['region_code', 'gender', 'created_at']
    search_fields = ['full_name', 'phone_number', 'email', 'location']
    ordering = ['-created_at']


@admin.register(Disease)
class DiseaseAdmin(admin.ModelAdmin):
    list_display = ['name', 'category', 'severity_level', 'created_at']
    list_filter = ['category', 'severity_level']
    search_fields = ['name', 'scientific_name', 'description']
    ordering = ['name']


@admin.register(Treatment)
class TreatmentAdmin(admin.ModelAdmin):
    list_display = ['medicine_name', 'disease', 'effectiveness_rating', 'frequency']
    list_filter = ['effectiveness_rating', 'disease']
    search_fields = ['medicine_name', 'active_ingredient']
    ordering = ['-effectiveness_rating']


@admin.register(Vendor)
class VendorAdmin(admin.ModelAdmin):
    list_display = ['name', 'vendor_type', 'location', 'region_code', 'is_verified', 'rating']
    list_filter = ['vendor_type', 'region_code', 'is_verified']
    search_fields = ['name', 'phone_number', 'address', 'location']
    ordering = ['-is_verified', '-rating']


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ['name', 'category', 'active_ingredient', 'is_active', 'updated_at']
    list_filter = ['category', 'is_active']
    search_fields = ['name', 'active_ingredient', 'description']
    filter_horizontal = ['treatments']


@admin.register(VendorProduct)
class VendorProductAdmin(admin.ModelAdmin):
    list_display = [
        'product', 'vendor', 'price', 'currency', 'package_size',
        'in_stock', 'offers_delivery', 'last_price_update',
    ]
    list_filter = ['in_stock', 'offers_delivery', 'currency', 'vendor__region_code']
    search_fields = ['product__name', 'vendor__name', 'product__active_ingredient']
    autocomplete_fields = ['product', 'vendor']


@admin.register(Diagnosis)
class DiagnosisAdmin(admin.ModelAdmin):
    list_display = ['id', 'diagnosis_type', 'farmer', 'disease', 'confidence_score', 'feedback_status', 'location', 'created_at']
    list_filter = ['diagnosis_type', 'feedback_status', 'disease', 'region_code', 'created_at']
    search_fields = ['farmer__full_name', 'location']
    ordering = ['-created_at']
    readonly_fields = ['raw_ml_response', 'created_at']


@admin.register(DiagnosisVendor)
class DiagnosisVendorAdmin(admin.ModelAdmin):
    list_display = ['diagnosis', 'vendor', 'distance_km', 'created_at']
    list_filter = ['created_at']
    search_fields = ['diagnosis__id', 'vendor__name']
    ordering = ['diagnosis', 'distance_km']



@admin.register(VendorInquiry)
class VendorInquiryAdmin(admin.ModelAdmin):
    list_display = ['vendor', 'channel', 'source', 'product', 'region_code', 'user', 'created_at']
    list_filter = ['channel', 'source', 'region_code', 'created_at']
    search_fields = ['vendor__name', 'product__name', 'user__username']
    ordering = ['-created_at']
    readonly_fields = ['vendor', 'diagnosis', 'product', 'user', 'channel', 'source', 'region_code', 'created_at']
