"""Browser contract tests; API responses are fixtures, not live model inference.
Run: python frontend/tests/browser_flow.py (requires playwright and Microsoft Edge).
"""
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
PNG = bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000b49444154789c636000020000050001a5f645400000000049454e44ae426082')

DISEASES = [
    {'id': 1, 'name': 'Cashew anthracnose', 'category': 'CROP', 'description': 'Fungal cashew disease.', 'symptoms': 'Dark spots', 'prevention_tips': 'Prune canopy', 'severity_level': 4, 'treatments': [{'medicine_name': 'Copper fungicide'}]},
    {'id': 2, 'name': 'Cassava mosaic', 'category': 'CROP', 'description': 'Viral cassava mosaic disease.', 'symptoms': 'Leaf distortion', 'prevention_tips': 'Use clean cuttings', 'severity_level': 4, 'treatments': []},
    {'id': 3, 'name': 'Maize leaf blight', 'category': 'CROP', 'description': 'Cigar-shaped leaf lesions.', 'symptoms': 'Tan lesions', 'prevention_tips': 'Rotate crops', 'severity_level': 3, 'treatments': [{'medicine_name': 'Mancozeb'}]},
    {'id': 4, 'name': 'Tomato_verticulium_wilt', 'category': 'CROP', 'description': 'Soil-borne tomato wilt.', 'symptoms': 'Wilting lower leaves', 'prevention_tips': 'Use resistant stock', 'severity_level': 4, 'treatments': []},
]

VENDORS = [
    {'id': 1, 'name': 'Kaduna Agro Supplies', 'vendor_type': 'AGRO_DEALER', 'phone_number': '08012345671', 'address': 'Shop 45, Kaduna Central Market', 'location': 'Kaduna Central, Kaduna', 'region_code': 'NG-KD', 'latitude': '10.523100', 'longitude': '7.438300', 'is_verified': True, 'rating': '4.50', 'inventory': [{'product': {'name': 'Mancozeb Fungicide'}, 'offers_delivery': True}]},
    {'id': 2, 'name': 'Kano Agricultural Pharmacy', 'vendor_type': 'PHARMACY', 'phone_number': '08012345673', 'address': 'No. 78, Kofar Mata', 'location': 'Kano Municipal, Kano', 'region_code': 'NG-KN', 'latitude': None, 'longitude': None, 'is_verified': True, 'rating': '4.30', 'inventory': [{'product': {'name': 'Copper oxychloride'}, 'offers_delivery': False}]},
]

with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge', headless=True)
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    state = {'fail': False, 'expired': False, 'saved': False, 'profiles': []}
    result = {'id': 7, 'disease_name': 'Maize leaf blight', 'confidence_score': '91.00', 'farmer_name': 'Test Farmer', 'location': 'Kaduna', 'created_at': '2026-10-08T10:00:00Z', 'image_url': '/media/crop.png', 'ml_model_version': 'yolov8', 'disease_details': {'description': 'Test condition', 'treatments': [{'medicine_name': 'Test treatment', 'dosage': 'Consult label', 'precautions': 'Consult an expert'}]}, 'recommended_vendors': [{'vendor': {'name': 'Test Dealer', 'location': 'Kaduna', 'phone_number': '08011111111'}}]}

    def route_handler(route):
        req = route.request
        url = urlparse(req.url)
        path = url.path
        def respond(data, status=200):
            route.fulfill(status=status, content_type='application/json', body=json.dumps(data))
        if '/api/v1/' in path:
            if req.method == 'OPTIONS':
                route.fulfill(status=204, headers={'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'})
                return
            if path.endswith('/health/'):
                respond({'status': 'ok', 'api': 'agrigani-core', 'ml_service_available': True}); return
            if path.endswith('/diseases/'):
                respond({'results': DISEASES, 'next': None}); return
            if path.endswith('/vendors/'):
                respond({'results': VENDORS, 'next': None}); return
            if path.endswith(('auth/login/', 'auth/register/')):
                respond({'token': 'fixture-token', 'user': {'username': 'farmer'}}); return
            assert req.headers.get('authorization') == 'Bearer fixture-token'
            if state['expired']:
                respond({'detail': 'Token has expired'}, 401); return
            if path.endswith('/farmers/'):
                if req.method == 'POST':
                    profile = json.loads(req.post_data); profile['id'] = 3; state['profiles'] = [profile]; respond(profile, 201)
                else: respond({'results': state['profiles'], 'next': None})
            elif path.endswith('/diagnoses/7/'):
                if req.method == 'DELETE': state['saved'] = False; route.fulfill(status=204)
                else: respond(result)
            elif path.endswith('/diagnoses/'):
                if req.method == 'POST':
                    assert b'name="farmer_id"' in req.post_data_buffer and b'name="image"' in req.post_data_buffer
                    if state['fail']: respond({'error': 'ML service unavailable'}, 503)
                    else: state['saved'] = True; respond(result, 201)
                else: respond({'results': [result] if state['saved'] else [], 'next': None})
            else: respond({}, 404)
        elif path == '/media/crop.png': route.fulfill(content_type='image/png', body=PNG)
        elif url.hostname == '127.0.0.1':
            file = ROOT / path.lstrip('/')
            if file.is_file():
                mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css'}.get(file.suffix, 'application/octet-stream')
                route.fulfill(content_type=mime, body=file.read_bytes())
            else: route.fulfill(status=404)
        else: route.abort()

    page.route('**/*', route_handler)
    # Same-origin API override keeps the fixture test independent of CORS infrastructure.
    page.add_init_script("window.AGRIGANI_API_BASE = '/api/v1';")

    # Public homepage, disease library, and vendor directory
    page.goto('http://127.0.0.1:5500/index.html')
    expect(page.locator('#hero-status-text')).to_have_text('AI Diagnosis · Nigeria · Live')
    expect(page.locator('#stat-diseases')).to_have_text('4')
    expect(page.locator('#stat-vendors')).to_have_text('2')
    expect(page.locator('#disease-preview-grid .dp-tile')).to_have_count(4)

    page.goto('http://127.0.0.1:5500/diseases.html')
    expect(page.locator('#hex-grid .hex-cell')).to_have_count(4)
    expect(page.locator('#disease-status')).to_contain_text('4 conditions loaded')
    page.locator('.type-tab[data-crop="tomato"]').click()
    expect(page.locator('#hex-grid .hex-cell:visible')).to_have_count(1)
    expect(page.locator('#hex-grid .hex-cell:visible')).to_contain_text('Tomato verticulium wilt')
    page.locator('.type-tab[data-crop="all"]').click()
    page.locator('#disease-search').fill('mosaic')
    expect(page.locator('#hex-grid .hex-cell:visible')).to_have_count(1)

    page.goto('http://127.0.0.1:5500/vendors.html')
    expect(page.locator('#vendors-grid .vendor-card')).to_have_count(2)
    expect(page.locator('#vendors-count')).to_contain_text('Showing 2 of 2 verified vendors')
    page.locator('#filter-delivery').check()
    expect(page.locator('#vendors-grid .vendor-card')).to_have_count(1)
    expect(page.locator('#vendors-grid .vendor-card')).to_contain_text('Kaduna Agro Supplies')
    page.locator('#clear-filters').click()
    expect(page.locator('#vendors-grid .vendor-card')).to_have_count(2)

    # Authenticated diagnosis, history, reopen, failure/retry, delete, and expiry
    page.goto('http://127.0.0.1:5500/diagnose.html')
    page.wait_for_url('**/login.html?next=*')
    page.locator('#account-toggle').click()
    page.locator('#username').fill('farmer'); page.locator('#password').fill('test-pass-123')
    page.locator('button[type=submit]').click()
    page.wait_for_url('**/diagnose.html')
    page.locator('#file-input').set_input_files({'name': 'crop.png', 'mimeType': 'image/png', 'buffer': PNG})
    page.locator('#farmer-name').fill('Test Farmer'); page.locator('#farmer-phone').fill('08011111111')
    page.locator('#farmer-location').fill('Kaduna'); page.locator('#farmer-region').select_option('NG-KD')
    page.locator('#diagnose-btn').click()
    expect(page.locator('#result-card')).to_be_visible()
    expect(page.locator('#r-empty')).to_be_hidden()
    expect(page.locator('#conf-val')).to_have_text('91%')
    expect(page.locator('#vendor-result-list')).to_contain_text('Test Dealer')
    expect(page.locator('#treatment-list')).to_contain_text('Consult an expert')
    page.locator('#save-btn').click()
    expect(page.locator('.archive-card')).to_have_count(1)
    page.reload(); expect(page.locator('.archive-card')).to_have_count(1)
    page.get_by_text('View result', exact=True).click()
    expect(page.locator('#conf-val')).to_have_text('91%')
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.locator('#new-diag-btn').click()
    state['fail'] = True
    page.locator('#file-input').set_input_files({'name': 'crop.png', 'mimeType': 'image/png', 'buffer': PNG})
    page.locator('#diagnose-btn').click()
    expect(page.locator('#r-error')).to_be_visible()
    expect(page.locator('#result-card')).to_be_hidden()
    expect(page.locator('#error-msg')).to_contain_text('ML service unavailable')
    state['fail'] = False
    page.locator('#retry-btn').click(); expect(page.locator('#result-card')).to_be_visible()
    page.goto('http://127.0.0.1:5500/history.html')
    page.on('dialog', lambda dialog: dialog.accept())
    page.get_by_text('Delete', exact=True).click(); expect(page.locator('.archive-card')).to_have_count(0)
    state['expired'] = True
    page.reload(); page.wait_for_url('**/login.html?next=*')
    assert page.evaluate("sessionStorage.getItem('agrigani.session')") is None
    assert not errors, errors
    browser.close()
    print('PASS: home, diseases, vendors, registration, auth redirect, profile, upload, result, history, reopen, mobile width, failure, retry, delete, expiry; no JS errors')
