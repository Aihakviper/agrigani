from datetime import datetime, timedelta, timezone
from io import BytesIO
from unittest.mock import patch

import jwt
from PIL import Image
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from agrigani_core.api.ml_service import MLRejectedImageError
from agrigani_core.core.models import Diagnosis, Farmer


@override_settings(ENABLE_MOCK_ML_FALLBACK=False)
class DiagnosisFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        response = self.client.post('/api/v1/auth/register/', {'username': 'farmer', 'password': 'test-pass-123'}, format='json')
        self.assertEqual(response.status_code, 201)
        login = self.client.post('/api/v1/auth/login/', {'username': 'farmer', 'password': 'test-pass-123'}, format='json')
        self.assertEqual(login.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + login.data['token'])
        profile = self.client.post('/api/v1/farmers/', {'full_name': 'Test Farmer', 'phone_number': '08011111111', 'location': 'Kaduna', 'region_code': 'NG-KD'}, format='json')
        self.assertEqual(profile.status_code, 201)
        self.farmer_id = profile.data['id']

    def image(self):
        data = BytesIO()
        Image.new('RGB', (10, 10), 'green').save(data, format='PNG')
        return SimpleUploadedFile('crop.png', data.getvalue(), content_type='image/png')

    def test_create_read_history_and_delete(self):
        with patch('agrigani_core.api.views.MLServiceClient') as ml, patch('agrigani_core.api.views.ObjectStorageService') as storage:
            ml.return_value.health_check.return_value = True
            ml.return_value.predict_disease.return_value = {'disease_name': 'Maize leaf blight', 'disease_confidence': .91, 'ml_model_version': 'test-real-contract'}
            storage.return_value.upload_image.return_value = '/media/crop.png'
            result = self.client.post('/api/v1/diagnoses/', {'farmer_id': self.farmer_id, 'image': self.image()}, format='multipart')
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(float(result.data['confidence_score']), 91)
        self.assertIn('treatments', result.data['disease_details'])
        self.assertIn('recommended_vendors', result.data)
        diagnosis_id = result.data['id']
        history = self.client.get('/api/v1/diagnoses/').data
        self.assertEqual(history['count'], 1)
        stats = self.client.get('/api/v1/diagnoses/statistics/').data
        self.assertEqual(stats['total_diagnoses'], 1)
        self.assertEqual(stats['disease_breakdown'], [{'disease': 'Maize leaf blight', 'count': 1}])
        self.assertEqual(self.client.get(f'/api/v1/diagnoses/{diagnosis_id}/').status_code, 200)
        fb = self.client.post(
            f'/api/v1/diagnoses/{diagnosis_id}/feedback/',
            {'feedback_status': 'INCORRECT', 'feedback_notes': 'Actually early blight'},
            format='json',
        )
        self.assertEqual(fb.status_code, 200)
        self.assertEqual(fb.data['feedback_status'], 'INCORRECT')
        detail = self.client.get(f'/api/v1/diagnoses/{diagnosis_id}/').data
        self.assertEqual(detail['feedback_status'], 'INCORRECT')
        self.assertEqual(detail['feedback_notes'], 'Actually early blight')
        self.assertEqual(self.client.delete(f'/api/v1/diagnoses/{diagnosis_id}/').status_code, 204)
        self.assertEqual(Diagnosis.objects.count(), 0)

    def test_ml_failure_does_not_create_fake_record(self):
        with patch('agrigani_core.api.views.MLServiceClient') as ml, patch('agrigani_core.api.views.ObjectStorageService'):
            ml.return_value.health_check.return_value = False
            result = self.client.post('/api/v1/diagnoses/', {'farmer_id': self.farmer_id, 'image': self.image()}, format='multipart')
        self.assertEqual(result.status_code, 500)
        self.assertEqual(Diagnosis.objects.count(), 0)

    def test_rejected_non_crop_image_returns_400_without_saving_record(self):
        with patch('agrigani_core.api.views.MLServiceClient') as ml, patch('agrigani_core.api.views.ObjectStorageService') as storage:
            ml.return_value.health_check.return_value = True
            ml.return_value.predict_disease.side_effect = MLRejectedImageError(
                'Human faces or portraits are not supported.'
            )
            storage.return_value.upload_image.return_value = '/media/human.png'
            result = self.client.post('/api/v1/diagnoses/', {'farmer_id': self.farmer_id, 'image': self.image()}, format='multipart')
        self.assertEqual(result.status_code, 400)
        self.assertEqual(result.data['error'], 'Human faces or portraits are not supported.')
        self.assertEqual(Diagnosis.objects.count(), 0)
        storage.return_value.delete_image.assert_called_once_with('/media/human.png')

    @override_settings(
        OBJECT_STORAGE_TYPE='supabase',
        OBJECT_STORAGE_URL='https://demo.supabase.co',
        OBJECT_STORAGE_KEY='service-secret',
        OBJECT_STORAGE_BUCKET='agrigani-images',
    )
    def test_supabase_storage_upload_and_delete(self):
        from agrigani_core.api.storage_service import ObjectStorageService

        service = ObjectStorageService()
        with patch('agrigani_core.api.storage_service.requests.post') as post_mock:
            post_mock.return_value.raise_for_status.return_value = None
            url = service.upload_image(self.image())
        self.assertTrue(url.startswith('https://demo.supabase.co/storage/v1/object/public/agrigani-images/diagnoses/'))
        self.assertEqual(post_mock.call_args.kwargs['headers']['Authorization'], 'Bearer service-secret')

        with patch('agrigani_core.api.storage_service.requests.delete') as delete_mock:
            delete_mock.return_value.raise_for_status.return_value = None
            deleted = service.delete_image(url)
        self.assertTrue(deleted)
        delete_mock.assert_called_once()

    @override_settings(FASTAPI_ML_SERVICE_URL='https://ml.example.com', ML_API_KEY='top-secret')
    def test_ml_client_forwards_api_key_header(self):
        from agrigani_core.api.ml_service import MLServiceClient

        client = MLServiceClient()
        with patch('agrigani_core.api.ml_service.requests.post') as post_mock:
            post_mock.return_value.status_code = 200
            post_mock.return_value.raise_for_status.return_value = None
            post_mock.return_value.json.return_value = {'disease_name': 'Maize healthy'}
            client.predict_disease('https://demo.supabase.co/storage/v1/object/public/agrigani-images/leaf.jpg')
        self.assertEqual(post_mock.call_args.kwargs['headers']['X-ML-API-Key'], 'top-secret')

    def test_other_account_cannot_use_farmer_or_view_records(self):
        other = get_user_model().objects.create_user('other', password='test-pass-456')
        farmer = Farmer.objects.create(user=other, full_name='Other', phone_number='08022222222', location='Kano', region_code='NG-KN')
        record = Diagnosis.objects.create(farmer=farmer, image_url='/media/other.png', confidence_score=80, location='Kano', region_code='NG-KN')
        self.assertEqual(self.client.get('/api/v1/diagnoses/').data['count'], 0)
        self.assertEqual(self.client.get('/api/v1/diagnoses/statistics/').data['total_diagnoses'], 0)
        self.assertEqual(self.client.get(f'/api/v1/diagnoses/{record.id}/').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/v1/diagnoses/{record.id}/').status_code, 404)
        result = self.client.post('/api/v1/diagnoses/', {'farmer_id': farmer.id, 'image': self.image()}, format='multipart')
        self.assertEqual(result.status_code, 404)

    def test_missing_and_expired_tokens(self):
        self.client.credentials()
        for path in ['farmers/', 'diagnoses/', 'diagnoses/statistics/']:
            self.assertEqual(self.client.get('/api/v1/' + path).status_code, 401)
        token = jwt.encode({'user_id': 1, 'exp': datetime.now(timezone.utc) - timedelta(seconds=1)}, settings.SECRET_KEY, algorithm='HS256')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
        self.assertEqual(self.client.get('/api/v1/diagnoses/').status_code, 401)


    def test_poultry_triage_creates_record_and_refers_verified_vet_clinic(self):
        from agrigani_core.core.models import Vendor

        vet = Vendor.objects.create(
            name='Kaduna Vet Clinic',
            vendor_type='VET_CLINIC',
            phone_number='08099990001',
            address='12 Vet Way',
            location='Kaduna',
            region_code='NG-KD',
            is_verified=True,
            rating=4.8,
        )
        res = self.client.post(
            '/api/v1/diagnoses/poultry-triage/',
            {
                'farmer_id': self.farmer_id,
                'bird_type': 'BROILER',
                'age_group': 'GROWER',
                'vaccinated': 'NO',
                'symptoms': ['twisted_neck', 'greenish_diarrhea', 'sudden_deaths'],
            },
            format='json',
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['diagnosis_type'], 'POULTRY')
        self.assertEqual(res.data['disease_name'], 'Poultry Newcastle Disease')
        self.assertTrue(res.data['raw_ml_response']['urgent_vet_alert'])
        self.assertEqual(res.data['recommended_vendors'][0]['vendor']['id'], vet.id)
        self.assertEqual(Diagnosis.objects.filter(diagnosis_type='POULTRY').count(), 1)
