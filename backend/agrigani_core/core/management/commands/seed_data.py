"""
Management command to populate database with sample data.
Usage: python manage.py seed_data
"""

from django.core.management.base import BaseCommand
from agrigani_core.api.crop_catalog import CROP_CLASS_CATALOG
from agrigani_core.api.poultry_catalog import POULTRY_DISEASE_CATALOG
from agrigani_core.core.models import Disease, Product, Treatment, Vendor, VendorProduct


def product_category(name, active_ingredient):
    text = f"{name} {active_ingredient}".lower()
    if 'vaccine' in text:
        return 'VACCINE'
    if 'electrolyte' in text or 'vitamin' in text:
        return 'SUPPLEMENT'
    if any(term in text for term in ('vet', 'anticoccidial', 'antibacterial', 'respiratory', 'disinfectant', 'amprolium')):
        return 'VET_MEDICINE'
    if 'miticide' in text:
        return 'MITICIDE'
    if 'biopesticide' in text or 'biological' in text or 'bacillus' in text:
        return 'BIOCONTROL'
    if 'insecticide' in text or 'emamectin' in text or 'whitefly' in text:
        return 'INSECTICIDE'
    if any(term in text for term in (
        'fungicide', 'copper', 'mancozeb', 'chlorothalonil', 'azoxystrobin'
    )):
        return 'FUNGICIDE'
    return 'OTHER'


class Command(BaseCommand):
    help = 'Populate database with sample diseases, treatments, and vendors'

    def handle(self, *args, **kwargs):
        self.stdout.write('Seeding database with sample data...')
        
        # Create model-aligned crop diseases and poultry triage conditions.
        diseases_data = [
            {
                'name': name,
                'scientific_name': entry.get('scientific_name', ''),
                'category': 'CROP',
                'description': entry['description'],
                'symptoms': entry['symptoms'],
                'causes': entry.get('causes', ''),
                'prevention_tips': entry.get('prevention_tips', ''),
                'severity_level': entry.get('severity_level', 3),
                'treatments': entry.get('treatments', []),
            }
            for name, entry in CROP_CLASS_CATALOG.items()
        ] + [
            {
                'name': name,
                'scientific_name': entry.get('scientific_name', ''),
                'category': 'LIVESTOCK',
                'description': entry['description'],
                'symptoms': entry['symptoms'],
                'causes': entry.get('causes', ''),
                'prevention_tips': entry.get('prevention_tips', ''),
                'severity_level': entry.get('severity_level', 3),
                'treatments': entry.get('treatments', []),
            }
            for name, entry in POULTRY_DISEASE_CATALOG.items()
        ]
        
        diseases_created = 0
        treatments_created = 0
        
        for disease_data in diseases_data:
            treatments_list = disease_data.pop('treatments')
            
            disease, created = Disease.objects.update_or_create(
                name=disease_data['name'],
                defaults=disease_data
            )
            
            if created:
                diseases_created += 1
                self.stdout.write(f'  Created disease: {disease.name}')
            else:
                self.stdout.write(f'  Updated disease: {disease.name}')

            for treatment_data in treatments_list:
                _, treatment_created = Treatment.objects.update_or_create(
                    disease=disease,
                    medicine_name=treatment_data['medicine_name'],
                    defaults=treatment_data
                )
                if treatment_created:
                    treatments_created += 1
        
        # Create sample vendors
        vendors_data = [
            {
                'name': 'Kaduna Agro Supplies',
                'vendor_type': 'AGRO_DEALER',
                'phone_number': '08012345671',
                'email': 'kaduna@agrosupplies.com',
                'address': 'Shop 45, Kaduna Central Market',
                'location': 'Kaduna Central, Kaduna',
                'region_code': 'NG-KD',
                'latitude': 10.5231,
                'longitude': 7.4383,
                'is_verified': True,
                'rating': 4.5
            },
            {
                'name': 'Green Valley Veterinary Clinic',
                'vendor_type': 'VET_CLINIC',
                'phone_number': '08012345672',
                'email': 'greenvalley@vet.ng',
                'address': '12 Ahmadu Bello Way, Kaduna',
                'location': 'Kaduna South, Kaduna',
                'region_code': 'NG-KD',
                'latitude': 10.5105,
                'longitude': 7.4165,
                'is_verified': True,
                'rating': 4.8
            },
            {
                'name': 'Kano Agricultural Pharmacy',
                'vendor_type': 'PHARMACY',
                'phone_number': '08012345673',
                'address': 'No. 78, Kofar Mata, Kano',
                'location': 'Kano Municipal, Kano',
                'region_code': 'NG-KN',
                'latitude': 12.0022,
                'longitude': 8.5919,
                'is_verified': True,
                'rating': 4.3
            },
            {
                'name': 'Abuja Farm Inputs',
                'vendor_type': 'AGRO_DEALER',
                'phone_number': '08012345674',
                'email': 'abuja@farminputs.ng',
                'address': 'Plot 234, Wuse Market',
                'location': 'Wuse, Abuja',
                'region_code': 'NG-FC',
                'latitude': 9.0579,
                'longitude': 7.4951,
                'is_verified': True,
                'rating': 4.6
            },
            {
                'name': 'Niger State Agro Services',
                'vendor_type': 'AGRO_DEALER',
                'phone_number': '08012345675',
                'address': 'Minna Main Market',
                'location': 'Minna, Niger',
                'region_code': 'NG-NI',
                'latitude': 9.6140,
                'longitude': 6.5489,
                'is_verified': False,
                'rating': 4.0
            }
        ]
        
        vendors_created = 0
        seeded_vendors = []
        
        for vendor_data in vendors_data:
            vendor, created = Vendor.objects.get_or_create(
                name=vendor_data['name'],
                defaults=vendor_data
            )
            
            if created:
                vendors_created += 1
                self.stdout.write(f'  Created vendor: {vendor.name}')
            seeded_vendors.append(vendor)

        products_created = 0
        listings_created = 0
        sellable_treatments = Treatment.objects.exclude(
            active_ingredient__iexact='N/A'
        ).exclude(
            medicine_name__istartswith='No treatment'
        ).exclude(
            medicine_name__istartswith='No chemical'
        )

        for treatment in sellable_treatments:
            product, created = Product.objects.update_or_create(
                name=treatment.medicine_name,
                defaults={
                    'category': product_category(
                        treatment.medicine_name,
                        treatment.active_ingredient,
                    ),
                    'active_ingredient': treatment.active_ingredient,
                    'description': f"Product option for {treatment.disease.name}",
                    'is_active': True,
                },
            )
            product.treatments.add(treatment)
            products_created += int(created)

            for vendor in seeded_vendors:
                if not vendor.is_verified:
                    continue
                is_livestock = treatment.disease.category == 'LIVESTOCK'
                if is_livestock and vendor.vendor_type not in ('VET_CLINIC', 'PHARMACY'):
                    continue
                if not is_livestock and vendor.vendor_type == 'VET_CLINIC':
                    continue
                _, listing_created = VendorProduct.objects.update_or_create(
                    vendor=vendor,
                    product=product,
                    defaults={
                        'price': 2500 + (product.id % 8) * 750,
                        'currency': 'NGN',
                        'package_size': '1 pack',
                        'in_stock': True,
                        'stock_quantity': 10,
                        'offers_delivery': vendor.region_code in {'NG-FC', 'NG-KD'},
                    },
                )
                listings_created += int(listing_created)
        
        self.stdout.write(self.style.SUCCESS(
            f'\nDatabase seeded successfully!\n'
            f'  - {diseases_created} diseases created\n'
            f'  - {treatments_created} treatments created\n'
            f'  - {vendors_created} vendors created\n'
            f'  - {products_created} products created\n'
            f'  - {listings_created} inventory listings created'
        ))
