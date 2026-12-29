"""
Structured poultry symptom triage catalog and weighted scoring engine for Nigeria.

Designed for decision support, immediate safe biosecurity guidance, and verified
veterinary clinic escalation — never automatic antibiotic/vaccine prescribing.
"""

from typing import Dict, List

BIRD_TYPES = ('BROILER', 'LAYER', 'LOCAL')
AGE_GROUPS = ('CHICK', 'GROWER', 'ADULT')
VACCINATION_STATUSES = ('YES', 'NO', 'UNKNOWN')

SYMPTOM_CODES = (
    'bloody_droppings',
    'greenish_diarrhea',
    'white_diarrhea',
    'yellow_diarrhea',
    'twisted_neck',
    'respiratory',
    'swollen_face',
    'comb_scabs',
    'sudden_deaths',
    'ruffled_weak',
    'egg_drop',
)

POULTRY_DISEASE_CATALOG: Dict[str, Dict] = {
    'Poultry Coccidiosis': {
        'scientific_name': 'Eimeria spp.',
        'severity_level': 4,
        'urgent_vet_alert': False,
        'description': (
            'Parasitic intestinal infection common in damp poultry litter, especially in young '
            'broilers and growers (2 to 6 weeks old). Causes bloody or dark-brown droppings and weakness.'
        ),
        'symptoms': (
            'Bloody or dark-brown watery droppings, ruffled feathers, huddling together, pale comb, '
            'reduced feed intake, and poor growth.'
        ),
        'causes': 'Coccidia parasites spreading rapidly through wet litter and contaminated drinkers.',
        'prevention_tips': (
            'Keep bedding dry at all times, raise drinkers to prevent spills, avoid overcrowding, '
            'and clean/disinfect pens between batches.'
        ),
        'biosecurity_steps': [
            'Isolate visibly weak or bloody-stool birds immediately.',
            'Remove wet, caked litter and replace with clean dry wood shavings.',
            'Scrub drinkers daily and provide clean drinking water with poultry electrolytes.',
            'Contact a verified veterinary clinic or agro-vet pharmacy to confirm treatment and exact dose.',
        ],
        'treatments': [
            {
                'medicine_name': 'Veterinary-Guided Anticoccidial',
                'active_ingredient': 'Amprolium / Toltrazuril (vet-guided)',
                'dosage': 'Confirm exact dose and withdrawal period with a licensed vet',
                'application_method': 'Oral solution in clean drinking water',
                'frequency': 'As prescribed by veterinary professional',
                'duration': 'Typically 3 to 5 days (vet-guided)',
                'precautions': 'Do not guess drug dosage; keep litter dry to prevent reinfection.',
                'effectiveness_rating': 5,
            },
            {
                'medicine_name': 'Oral Poultry Electrolytes & Vitamins',
                'active_ingredient': 'Electrolytes, Vitamin K, Vitamin A',
                'dosage': 'Follow product label rate in clean drinking water',
                'application_method': 'Drinking water support while awaiting vet review',
                'frequency': 'Daily during recovery',
                'duration': '3 to 5 days',
                'precautions': 'Supportive hydration only — does not replace veterinary diagnosis.',
                'effectiveness_rating': 4,
            },
        ],
        'weights': {
            'bloody_droppings': 4.5,
            'ruffled_weak': 1.5,
            'sudden_deaths': 1.0,
            'yellow_diarrhea': 0.5,
        },
        'age_bonus': {'GROWER': 1.2, 'CHICK': 0.6},
    },
    'Poultry Newcastle Disease': {
        'scientific_name': 'Avian orthoavulavirus 1 (NDV)',
        'severity_level': 5,
        'urgent_vet_alert': True,
        'description': (
            'Highly contagious viral poultry disease capable of causing rapid flock mortality. '
            'There is no antibiotic cure; urgent biosecurity and veterinary intervention are critical.'
        ),
        'symptoms': (
            'Greenish watery diarrhea, twisted neck or paralysis, gasping/wheezing, sudden high '
            'mortality, and sharp drop in egg production or soft-shelled eggs.'
        ),
        'causes': 'Newcastle Disease Virus spread via wild birds, infected flocks, shoes, crates, and visitors.',
        'prevention_tips': (
            'Follow a strict vaccination schedule (Lasota / Hitchner B1 / Komarov as advised by a vet), '
            'restrict farm visitors, and quarantine new birds for at least 14 days.'
        ),
        'biosecurity_steps': [
            'URGENT: Isolate sick birds immediately and stop moving birds, eggs, or crates off the farm.',
            'Do not give random antibiotics — Newcastle is viral and requires immediate veterinary guidance.',
            'Disinfect footbaths, boots, feeders, and drinkers with a poultry biosecurity disinfectant.',
            'Call or WhatsApp a verified veterinary clinic immediately to confirm and protect remaining birds.',
        ],
        'treatments': [
            {
                'medicine_name': 'No chemical cure — Urgent Vet Escalation & Biosecurity',
                'active_ingredient': 'N/A',
                'dosage': 'N/A',
                'application_method': 'Immediate isolation, disinfection, and veterinary outbreak review',
                'frequency': 'Immediate action',
                'duration': 'Until cleared by veterinary officer',
                'precautions': 'Do not sell sick birds or move poultry between farms; alert a local vet immediately.',
                'effectiveness_rating': 5,
            },
            {
                'medicine_name': 'Oral Poultry Electrolytes & Vitamins',
                'active_ingredient': 'Electrolytes & Multivitamins',
                'dosage': 'Follow product label rate',
                'application_method': 'Supportive hydration in clean water while awaiting vet',
                'frequency': 'Daily',
                'duration': '3 to 5 days',
                'precautions': 'Supportive care only; follow licensed veterinarian instructions for flock vaccination.',
                'effectiveness_rating': 3,
            },
        ],
        'weights': {
            'twisted_neck': 4.5,
            'greenish_diarrhea': 3.2,
            'sudden_deaths': 2.5,
            'respiratory': 1.8,
            'egg_drop': 1.8,
            'ruffled_weak': 0.8,
        },
        'age_bonus': {'ADULT': 0.7, 'GROWER': 0.5},
        'unvaccinated_bonus': 1.2,
    },
    'Poultry Gumboro (IBD)': {
        'scientific_name': 'Infectious Bursal Disease Virus',
        'severity_level': 5,
        'urgent_vet_alert': True,
        'description': (
            'Acute viral disease mainly affecting young chickens (2 to 6 weeks old). '
            'Damages the immune system and causes rapid dehydration and sudden losses.'
        ),
        'symptoms': (
            'Whitish watery diarrhea, trembling, huddling tightly, severe depression, ruffled feathers, '
            'and sudden deaths peaking over 3 to 5 days in young flocks.'
        ),
        'causes': 'Infectious Bursal Disease virus persisting in poorly disinfected poultry houses.',
        'prevention_tips': (
            'Vaccinate chicks on schedule with vet-approved IBD vaccines and thoroughly wash/disinfect '
            'poultry houses between batches.'
        ),
        'biosecurity_steps': [
            'URGENT: Separate weak chicks and keep the brooder/pen warm and stress-free.',
            'Provide clean water with oral electrolytes immediately to fight dehydration.',
            'Do not administer harsh drugs without a veterinarian — Gumboro is viral and damages kidneys.',
            'Contact a verified veterinary clinic right away for outbreak management.',
        ],
        'treatments': [
            {
                'medicine_name': 'No chemical cure — Supportive Hydration & Vet Review',
                'active_ingredient': 'N/A',
                'dosage': 'N/A',
                'application_method': 'Strict isolation, warmth, and immediate veterinary consultation',
                'frequency': 'Immediate action',
                'duration': '5 to 7 days monitoring',
                'precautions': 'Avoid unprescribed antibiotics that can worsen kidney stress in young chicks.',
                'effectiveness_rating': 5,
            },
            {
                'medicine_name': 'Oral Poultry Electrolytes & Vitamins',
                'active_ingredient': 'Electrolytes, Glucose, Multivitamins',
                'dosage': 'Follow product label rate in clean water',
                'application_method': 'Continuous access in clean drinkers',
                'frequency': 'Refresh twice daily',
                'duration': '5 days',
                'precautions': 'Keep drinkers clean and confirm next-batch vaccination plan with a vet.',
                'effectiveness_rating': 4,
            },
        ],
        'weights': {
            'white_diarrhea': 4.0,
            'sudden_deaths': 2.4,
            'ruffled_weak': 2.0,
            'twisted_neck': 0.8,
        },
        'age_bonus': {'GROWER': 2.2, 'CHICK': 1.2},
        'unvaccinated_bonus': 1.2,
    },
    'Poultry Fowl Typhoid (Salmonella)': {
        'scientific_name': 'Salmonella enterica serovar Gallinarum',
        'severity_level': 4,
        'urgent_vet_alert': False,
        'description': (
            'Bacterial poultry disease causing yellowish or greenish diarrhea, pale combs, '
            'poor appetite, and rising mortality across growers and layers.'
        ),
        'symptoms': (
            'Yellowish or greenish diarrhea, ruffled feathers, pale shrunken comb, drop in feed '
            'intake, reduced egg production, and sporadic to rising deaths.'
        ),
        'causes': 'Salmonella bacteria transmitted via contaminated feed, water, rodents, or carrier birds.',
        'prevention_tips': (
            'Source chicks from certified hatcheries, control rodents/flies, sanitize water lines, '
            'and clean feeders daily.'
        ),
        'biosecurity_steps': [
            'Isolate sick birds and remove dead birds promptly for safe disposal.',
            'Sanitize drinkers and water storage tanks; keep rodents away from feed.',
            'Consult a veterinary clinic for confirmation before starting any antibiotic course.',
        ],
        'treatments': [
            {
                'medicine_name': 'Veterinary-Guided Antibacterial & Hygiene Plan',
                'active_ingredient': 'Vet-prescribed sensitivity-guided therapy',
                'dosage': 'Follow licensed veterinary prescription and egg/meat withdrawal period',
                'application_method': 'Administer only as directed by a veterinary professional',
                'frequency': 'As prescribed',
                'duration': 'Complete full prescribed course',
                'precautions': 'Observe meat and egg withdrawal periods strictly; never under-dose antibiotics.',
                'effectiveness_rating': 4,
            },
            {
                'medicine_name': 'Veterinary Biosecurity Disinfectant',
                'active_ingredient': 'Broad-spectrum poultry disinfectant',
                'dosage': 'Dilute strictly per label instructions',
                'application_method': 'Footbaths, drinkers, feeders, and pen surfaces',
                'frequency': 'Daily footbath refresh during outbreak',
                'duration': 'Ongoing biosecurity',
                'precautions': 'Keep chemical concentrate away from birds and drinking water.',
                'effectiveness_rating': 4,
            },
        ],
        'weights': {
            'yellow_diarrhea': 4.0,
            'greenish_diarrhea': 1.5,
            'ruffled_weak': 1.5,
            'sudden_deaths': 1.4,
            'egg_drop': 1.4,
            'white_diarrhea': 0.8,
        },
        'age_bonus': {'ADULT': 1.0, 'GROWER': 0.6},
    },
    'Poultry Chronic Respiratory Disease (CRD)': {
        'scientific_name': 'Mycoplasma gallisepticum',
        'severity_level': 3,
        'urgent_vet_alert': False,
        'description': (
            'Common respiratory infection triggered or worsened by poor ventilation, dust, '
            'ammonia buildup, or cold stress in broilers and layers.'
        ),
        'symptoms': (
            'Coughing, sneezing, rattling breathing, watery eyes, nasal discharge, swollen face '
            'or sinuses, slower weight gain, and drop in egg lay.'
        ),
        'causes': 'Mycoplasma infection aggravated by dusty/ammonia-heavy litter and poor airflow.',
        'prevention_tips': (
            'Improve poultry house ventilation without cold drafts, reduce dust and ammonia buildup, '
            'and avoid overcrowding.'
        ),
        'biosecurity_steps': [
            'Check pen ventilation immediately — strong ammonia smell worsens respiratory illness.',
            'Isolate birds with severe facial swelling or noisy breathing.',
            'Contact a veterinary clinic to confirm CRD vs viral respiratory disease before medicating.',
        ],
        'treatments': [
            {
                'medicine_name': 'Veterinary-Guided Respiratory Therapy',
                'active_ingredient': 'Vet-prescribed respiratory treatment',
                'dosage': 'Confirm exact medication and withdrawal period with a vet',
                'application_method': 'As directed by veterinary clinic',
                'frequency': 'As prescribed',
                'duration': 'Typically 3 to 5 days (vet-guided)',
                'precautions': 'Fix ventilation and wet litter alongside treatment or symptoms will return.',
                'effectiveness_rating': 4,
            },
            {
                'medicine_name': 'Oral Poultry Electrolytes & Vitamins',
                'active_ingredient': 'Vitamin C, Electrolytes, Multivitamins',
                'dosage': 'Follow product label rate',
                'application_method': 'Drinking water support',
                'frequency': 'Daily',
                'duration': '3 to 5 days',
                'precautions': 'Supportive stress relief only; consult a vet if breathing worsens.',
                'effectiveness_rating': 3,
            },
        ],
        'weights': {
            'respiratory': 4.0,
            'swollen_face': 3.8,
            'egg_drop': 1.2,
            'ruffled_weak': 0.8,
        },
        'age_bonus': {'GROWER': 0.6, 'ADULT': 0.6},
    },
    'Poultry Fowl Pox': {
        'scientific_name': 'Avipoxvirus',
        'severity_level': 3,
        'urgent_vet_alert': False,
        'description': (
            'Slow-spreading viral disease transmitted by mosquitoes and biting insects, producing '
            'distinct dark scabs or wart-like lesions on combs, wattles, eyelids, and beaks.'
        ),
        'symptoms': (
            'Dark scabs or raised wart-like nodules on comb, wattles, face, eyelids, or beak; '
            'mild drop in egg production if eyes or mouth are affected.'
        ),
        'causes': 'Fowl pox virus spread by mosquitoes, biting insects, and contact with infected scabs.',
        'prevention_tips': (
            'Drain standing water near pens to reduce mosquitoes, screen open windows where possible, '
            'and vaccinate healthy flocks as guided by a vet.'
        ),
        'biosecurity_steps': [
            'Isolate birds with scabs near eyes or beak so they can eat and drink calmly.',
            'Control mosquitoes around the poultry house and keep drinkers clean.',
            'Consult a veterinary clinic for safe antiseptic wound care and prevention for unaffected pens.',
        ],
        'treatments': [
            {
                'medicine_name': 'Veterinary Biosecurity Disinfectant',
                'active_ingredient': 'Vet-approved hygiene & mosquito control',
                'dosage': 'Follow label instructions for housing sanitation',
                'application_method': 'Clean equipment and isolate affected birds',
                'frequency': 'Regular sanitation',
                'duration': '2 to 4 weeks until scabs heal',
                'precautions': 'Do not peel scabs off forcefully; consult a vet if mouth lesions prevent eating.',
                'effectiveness_rating': 4,
            },
        ],
        'weights': {
            'comb_scabs': 5.0,
            'swollen_face': 1.5,
            'egg_drop': 0.8,
            'ruffled_weak': 0.5,
        },
        'age_bonus': {'ADULT': 0.6, 'GROWER': 0.5},
    },
}


def get_poultry_catalog_entry(disease_name: str) -> Dict:
    return POULTRY_DISEASE_CATALOG.get(disease_name, {})


def evaluate_poultry_triage(
    symptoms: List[str],
    bird_type: str = 'BROILER',
    age_group: str = 'GROWER',
    vaccinated: str = 'UNKNOWN',
) -> Dict:
    """Compute a weighted poultry triage result from structured field symptoms."""
    symptom_set = {s for s in symptoms if s in SYMPTOM_CODES}
    if not symptom_set:
        raise ValueError("Select at least one poultry symptom to run triage.")

    scored = []
    for name, entry in POULTRY_DISEASE_CATALOG.items():
        weights = entry.get('weights', {})
        score = sum(weights.get(sym, 0.0) for sym in symptom_set)
        if score <= 0:
            continue
        score += entry.get('age_bonus', {}).get(age_group, 0.0)
        if vaccinated == 'NO':
            score += entry.get('unvaccinated_bonus', 0.0)
        if bird_type == 'LAYER' and 'egg_drop' in symptom_set and 'egg_drop' in weights:
            score += 0.6
        scored.append((name, score, entry))

    if not scored:
        # Fallback to general flock observation -> Coccidiosis / vet review
        fallback_name = 'Poultry Coccidiosis'
        scored = [(fallback_name, 1.0, POULTRY_DISEASE_CATALOG[fallback_name])]

    scored.sort(key=lambda item: (-item[1], -item[2]['severity_level'], item[0]))

    total_score = sum(item[1] for item in scored[:3]) or 1.0
    top_name, top_score, top_entry = scored[0]

    # Calibrate symptom-triage confidence conservatively (0.48 - 0.88; never fake 99% lab certainty)
    relative_share = top_score / total_score
    strength_factor = min(1.0, top_score / 6.0)
    confidence = round(min(0.88, max(0.48, 0.42 + 0.28 * relative_share + 0.22 * strength_factor)), 4)

    top_predictions = [
        {
            'disease': name,
            'confidence': round(min(0.88, max(0.08, (score / total_score) * confidence)), 4),
        }
        for name, score, _ in scored[:3]
    ]
    top_predictions[0]['confidence'] = confidence

    urgent_vet_alert = bool(
        top_entry.get('urgent_vet_alert')
        or 'sudden_deaths' in symptom_set
        or 'twisted_neck' in symptom_set
    )

    return {
        'disease_name': top_name,
        'disease_confidence': confidence,
        'is_healthy': False,
        'urgent_vet_alert': urgent_vet_alert,
        'severity': (
            'Urgent veterinary attention recommended'
            if urgent_vet_alert
            else 'Symptom triage — confirm with a veterinary professional'
        ),
        'biosecurity_steps': top_entry.get('biosecurity_steps', []),
        'top_predictions': top_predictions,
        'ml_model_version': 'poultry-triage-v1.0',
        'triage_input': {
            'bird_type': bird_type,
            'age_group': age_group,
            'vaccinated': vaccinated,
            'symptoms': sorted(symptom_set),
        },
    }
