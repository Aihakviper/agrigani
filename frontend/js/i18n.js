/* ═══════════════════════════════════════════════════════════
   I18N.JS — English · Hausa · Nigerian Pidgin language switcher
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const STORAGE_KEY = 'agrigani.lang';
  const LANGS = [
    { code: 'en', label: 'EN', name: 'English', speech: 'en-NG' },
    { code: 'ha', label: 'HA', name: 'Hausa', speech: 'ha-NG' },
    { code: 'pcm', label: 'PCM', name: 'Pidgin', speech: 'en-NG' }
  ];

  const DICT = {
    en: {
      nav_home: 'Home',
      nav_diagnose: 'Diagnose',
      nav_history: 'History',
      nav_diseases: 'Diseases',
      nav_vendors: 'Vendors',
      nav_cta: 'Check Crop',
      home_sub: 'Take a photo of cashew, cassava, maize, or tomato. AgriGani tells you what is wrong, how to treat it, and nearby shops with medicine.',
      home_cta: 'Check Your Crop',
      home_how: 'How it works',
      crop_cashew: 'Cashew',
      crop_cassava: 'Cassava',
      crop_maize: 'Maize',
      crop_tomato: 'Tomato',
      diag_eyebrow: 'Crop Scanner',
      diag_title: 'Check Your Crop',
      diag_sub: 'Take a clear photo of one leaf or fruit. AgriGani shows what is wrong, how to treat it, and nearby shops with medicine.',
      step_1: 'Take Photo',
      step_2: 'Farmer Details',
      step_3: 'See Treatment',
      panel_step1: 'Step 1 · Crop Photo',
      chamber_label: 'Tap here to add a leaf or fruit photo',
      chamber_sub: 'Cashew · Cassava · Maize · Tomato',
      btn_take_photo: 'Take Photo',
      btn_choose_photo: 'Choose Photo',
      btn_change_photo: 'Change photo',
      tip_closeup: '✓ 1 leaf close-up',
      tip_light: '✓ Good daylight',
      tip_steady: '✓ Hold steady',
      panel_step2: 'Step 2 · Farmer Profile',
      farmer_search_label: 'Find farmer (name, phone, or village)',
      farmer_search_ph: 'Search saved farmers…',
      farmer_select_label: 'Select farmer',
      farmer_add_opt: '+ Add new farmer',
      farmer_new_btn: '+ New',
      farmer_name_label: 'Farmer full name',
      farmer_phone_label: 'Phone number',
      farmer_loc_label: 'Village / Town / LGA',
      farmer_state_label: 'State',
      farmer_state_opt: 'Select state',
      diag_note: 'Photos are compressed automatically to save mobile data. Results save to your history.',
      btn_check_crop: 'Check My Crop',
      empty_title: 'Ready to check your crop',
      empty_desc: 'Add a crop photo on the left and tap Check My Crop. Treatment steps and nearby shops will appear here.',
      loading_title: 'Checking your crop photo…',
      loading_sub: 'Please wait a few seconds…',
      err_title: 'Could not check photo',
      btn_retry: 'Try again',
      rc_healthy: 'Healthy Crop',
      rc_found: 'Condition Found',
      btn_listen: 'Listen',
      btn_stop: 'Stop',
      btn_share_wa: 'Share on WhatsApp',
      rc_match_unit: 'match',
      rc_about: 'What this means',
      rc_treatment: 'What to do next',
      rc_vendors: 'Where to buy medicine nearby',
      btn_all_vendors: 'See all verified shops',
      rc_disclaimer: 'Decision support only — confirm with an agricultural extension officer before applying pesticides.',
      btn_history: 'View saved history',
      btn_new_scan: 'Check another crop',
      guidance_good: 'Good news: your crop looks healthy. Keep checking your farm regularly.',
      guidance_high: 'Strong match ({pct}%). Follow the treatment steps below or contact a verified shop.',
      guidance_med: 'Likely match ({pct}%). Check a few more leaves and confirm with an extension officer.',
      guidance_low: 'Not fully sure ({pct}%). Take a clearer close-up in daylight or ask an extension officer.',
      no_vendors: 'No verified shops found in your state yet. Tap below to browse all shops.',
      no_treatment: 'No treatment guidance is available for this result. Consult an agricultural extension professional.',
      login_title_in: 'Sign in',
      login_title_up: 'Create account',
      login_sub: 'For farmers and field agents. Sign in to check crops and save farm records.',
      login_user: 'Username or phone',
      login_pass: 'Password',
      login_switch_up: 'New here? Create an account',
      login_switch_in: 'Already registered? Sign in',
      t_use: 'Use',
      t_apply: 'How to apply',
      t_freq: 'How often',
      t_dur: 'For how long',
      t_safe: 'Safety',
      t_prev: 'Prevention',
      share_header: 'AgriGani Crop Check Result',
      share_farmer: 'Farmer',
      share_condition: 'Condition',
      share_match: 'Confidence',
      share_steps: 'Treatment',
      share_shop: 'Nearby Shop',
      spoken_intro: 'AgriGani result',
      btn_gps: 'Use GPS for nearest shops',
      gps_locating: 'Finding location…',
      gps_ready: 'GPS ready',
      gps_denied: 'GPS unavailable — using state instead',
      km_away: '{km} km away',
      fb_question: 'Did this match what you see on the farm?',
      fb_yes: '✓ Yes, looks right',
      fb_no: '✕ Not right',
      fb_note_ph: 'Optional: what disease or crop is it?',
      fb_send: 'Send',
      fb_saved_yes: 'Thanks! Confirmed accurate — this helps improve AgriGani.',
      fb_saved_no: 'Thanks! Feedback saved for our agronomy team to review.',
      pwa_title: 'Install AgriGani App',
      pwa_sub: 'Open from your home screen like a phone app',
      pwa_install: 'Install',
      mode_crop: 'Crop Photo',
      mode_poultry: 'Poultry Check',
      panel_step1_poultry: 'Step 1 · Poultry Symptoms',
      step_1_poultry: 'Select Signs',
      btn_check_poultry: 'Check My Poultry',
      p_bird_type: 'Bird type',
      p_broiler: 'Broiler',
      p_layer: 'Layer',
      p_local: 'Local / Cockerel',
      p_age: 'Flock age',
      p_chick: '< 2 weeks',
      p_grower: '2 – 6 weeks',
      p_adult: '> 6 weeks',
      p_vaccinated: 'Vaccinated on schedule?',
      p_yes: 'Yes',
      p_no: 'No',
      p_unsure: 'Not sure',
      p_signs_label: 'Tap every sign you see in the flock',
      sym_bloody: 'Bloody / brown stool',
      sym_green: 'Greenish watery stool',
      sym_white: 'White watery stool',
      sym_yellow: 'Yellowish diarrhea',
      sym_neck: 'Twisted neck / weak legs',
      sym_resp: 'Coughing / gasping',
      sym_face: 'Swollen face / eyes',
      sym_scabs: 'Scabs on comb / beak',
      sym_deaths: 'Sudden deaths',
      sym_weak: 'Ruffled / not eating',
      sym_eggs: 'Drop in eggs',
      p_triage_badge: 'Poultry Symptom Triage',
      p_urgent_banner: 'URGENT VET ALERT: Possible serious viral outbreak. Isolate sick birds immediately and contact a verified veterinary clinic below.',
      p_triage_banner: 'Poultry symptom triage ({pct}%). Follow biosecurity steps below and confirm with a licensed veterinarian before giving drugs.',
      p_biosecurity: 'Biosecurity',
      p_vendors_heading: 'Verified vet clinics & pharmacies nearby'
    },
    ha: {
      nav_home: 'Gida',
      nav_diagnose: 'Duba Gona',
      nav_history: 'Tarihi',
      nav_diseases: 'Cututtuka',
      nav_vendors: 'Shaguna',
      nav_cta: 'Duba Gona',
      home_sub: 'Ɗauki hoton kaju, rogo, masara, ko tumatir. AgriGani zai nuna cutar, yadda za a yi magani, da shagunan magani kusa da kai.',
      home_cta: 'Duba Amfanin Gonarka',
      home_how: 'Yadda yake aiki',
      crop_cashew: 'Kaju',
      crop_cassava: 'Rogo',
      crop_maize: 'Masara',
      crop_tomato: 'Tumatir',
      diag_eyebrow: 'Na’urar Duba Gona',
      diag_title: 'Duba Amfanin Gonarka',
      diag_sub: 'Ɗauki hoto mai haske na ganye ko ‘ya’yan itace guda ɗaya. AgriGani zai nuna matsalar, magani, da shaguna kusa da kai.',
      step_1: 'Ɗauki Hoto',
      step_2: 'Bayanin Manomi',
      step_3: 'Ganin Magani',
      panel_step1: 'Mataki 1 · Hoton Amfanin Gona',
      chamber_label: 'Danna nan don saka hoton ganye ko ‘ya’yan itace',
      chamber_sub: 'Kaju · Rogo · Masara · Tumatir',
      btn_take_photo: 'Ɗauki Hoto',
      btn_choose_photo: 'Zaɓi Hoto',
      btn_change_photo: 'Canza hoto',
      tip_closeup: '✓ Ganye 1 a kusa',
      tip_light: '✓ Haske mai kyau',
      tip_steady: '✓ Riƙe waya sosai',
      panel_step2: 'Mataki 2 · Bayanin Manomi',
      farmer_search_label: 'Nemo manomi (suna, lambar waya, ko gari)',
      farmer_search_ph: 'Bincika manoma…',
      farmer_select_label: 'Zaɓi manomi',
      farmer_add_opt: '+ Ƙara sabon manomi',
      farmer_new_btn: '+ Sabo',
      farmer_name_label: 'Cikakken sunan manomi',
      farmer_phone_label: 'Lambar waya',
      farmer_loc_label: 'Ƙauye / Gari / Ƙaramar Hukuma',
      farmer_state_label: 'Jiha',
      farmer_state_opt: 'Zaɓi jiha',
      diag_note: 'Ana rage girman hoto ta atomatik don adana data. Ana adana sakamako a tarihi.',
      btn_check_crop: 'Duba Amfanin Gona',
      empty_title: 'A shirye don duba gona',
      empty_desc: 'Saka hoton amfanin gona sannan ka danna Duba Amfanin Gona. Magani da shaguna za su bayyana a nan.',
      loading_title: 'Ana duba hoton gonarka…',
      loading_sub: 'Da fatan a jira kaɗan…',
      err_title: 'Ba a iya duba hoton ba',
      btn_retry: 'Sake gwadawa',
      rc_healthy: 'Amfanin Gona Lafiya',
      rc_found: 'Cutar da Aka Gano',
      btn_listen: 'Saurara',
      btn_stop: 'Tsayar',
      btn_share_wa: 'Tura ta WhatsApp',
      rc_match_unit: 'tabbaci',
      rc_about: 'Ma’anar wannan',
      rc_treatment: 'Abin da za a yi',
      rc_vendors: 'Inda za a sayi magani kusa',
      btn_all_vendors: 'Duba duk shaguna',
      rc_disclaimer: 'Wannan shawara ce kawai — ka tuntuɓi malamin gona kafin fesa magani.',
      btn_history: 'Duba tarihin bincike',
      btn_new_scan: 'Duba wani amfanin gona',
      guidance_good: 'Labari mai daɗi: amfanin gonarka yana da lafiya! Ci gaba da kula da gonarka.',
      guidance_high: 'An gano sosai ({pct}%). Bi matakan magani a ƙasa ko tuntuɓi shagon magani.',
      guidance_med: 'Mai yiwuwa wannan ce ({pct}%). Duba wasu ganye kuma ka tuntuɓi malamin gona.',
      guidance_low: 'Ba a tabbatar sosai ba ({pct}%). Ɗauki hoto mai haske kusa da ganye ko ka tuntuɓi malamin gona.',
      no_vendors: 'Babu shagon magani da aka tabbatar a jiharka tukuna. Danna ƙasa don ganin duka shaguna.',
      no_treatment: 'Babu bayanin magani a nan. Tuntuɓi malamin gona.',
      login_title_in: 'Shiga',
      login_title_up: 'Buɗe asusu',
      login_sub: 'Don manoma da wakilan gona. Shiga don duba gona da adana bayanai.',
      login_user: 'Sunan mai amfani ko lambar waya',
      login_pass: 'Kalmar sirri',
      login_switch_up: 'Sabon mai amfani? Buɗe asusu',
      login_switch_in: 'Kana da asusu? Shiga',
      t_use: 'Yi amfani da',
      t_apply: 'Yadda za a sa',
      t_freq: 'Sau nawa',
      t_dur: 'Tsawon lokaci',
      t_safe: 'Kariya',
      t_prev: 'Rigakafi',
      share_header: 'Sakamakon Duba Gona na AgriGani',
      share_farmer: 'Manomi',
      share_condition: 'Matsala / Cuta',
      share_match: 'Tabbaci',
      share_steps: 'Magani',
      share_shop: 'Shagon Magani',
      spoken_intro: 'Sakamakon AgriGani',
      btn_gps: 'Yi amfani da GPS don shaguna mafi kusa',
      gps_locating: 'Ana neman wuri…',
      gps_ready: 'An samu GPS',
      gps_denied: 'GPS bai samu ba — za a yi amfani da jiha',
      km_away: 'nisan km {km}',
      fb_question: 'Shin wannan sakamakon ya yi daidai da abin da kake gani a gona?',
      fb_yes: '✓ E, daidai ne',
      fb_no: '✕ Ba daidai ba',
      fb_note_ph: 'Idan ka sani, wace cuta ce ko amfani?',
      fb_send: 'Aika',
      fb_saved_yes: 'Mun gode! An tabbatar da sakamakon — yana taimaka wa AgriGani.',
      fb_saved_no: 'Mun gode! An adana gyaranka don binciken ƙwararru.',
      pwa_title: 'Saka Manhajar AgriGani',
      pwa_sub: 'Buɗe kai tsaye daga allon wayarka kamar app',
      pwa_install: 'Saka',
      mode_crop: 'Hoton Amfani',
      mode_poultry: 'Duba Kaji',
      panel_step1_poultry: 'Mataki 1 · Alamomin Ciwon Kaji',
      step_1_poultry: 'Zaɓi Alamomi',
      btn_check_poultry: 'Duba Kaji Na',
      p_bird_type: 'Nau’in kaji',
      p_broiler: 'Kajin nama (Broiler)',
      p_layer: 'Kajin ƙwai (Layer)',
      p_local: 'Kajin gida',
      p_age: 'Shekarun kaji',
      p_chick: 'Ƙasa da mako 2',
      p_grower: 'Mako 2 – 6',
      p_adult: 'Sama da mako 6',
      p_vaccinated: 'An yi allurar rigakafi?',
      p_yes: 'E',
      p_no: 'A’a',
      p_unsure: 'Ban sani ba',
      p_signs_label: 'Danna duk alamomin da kake gani a garken kaji',
      sym_bloody: 'Kashi mai jini / ruwan ƙasa',
      sym_green: 'Koren kashi mai ruwa',
      sym_white: 'Farin kashi mai ruwa',
      sym_yellow: 'Rawayan zawo',
      sym_neck: 'Murɗewar wuya / raunin ƙafa',
      sym_resp: 'Tari / haki',
      sym_face: 'Kumburin fuska / ido',
      sym_scabs: 'Ƙuraje a tseko / baki',
      sym_deaths: 'Mutuwar kaji ba zato',
      sym_weak: 'Kumbura fuka-fuki / rashin ci',
      sym_eggs: 'Ragowar ƙwai',
      p_triage_badge: 'Binciken Alamomin Kaji',
      p_urgent_banner: 'GAGGĀWA: Yana iya zama mummunar cutar kaji. Raba marasa lafiya nan take kuma ka kira likitan dabbobi a ƙasa!',
      p_triage_banner: 'Binciken alamomin kaji ({pct}%). Bi matakan tsabta a ƙasa kuma ka tuntuɓi likitan dabbobi kafin ba da magani.',
      p_biosecurity: 'Tsaro da tsabta',
      p_vendors_heading: 'Asibitocin dabbobi da shaguna kusa'
    },
    pcm: {
      nav_home: 'Home',
      nav_diagnose: 'Check Crop',
      nav_history: 'History',
      nav_diseases: 'Diseases',
      nav_vendors: 'Shops',
      nav_cta: 'Check Crop',
      home_sub: 'Snap photo of cashew, cassava, maize, or tomato. AgriGani go tell you wetin dey worry am, how to treat am, and nearby shop to buy medicine.',
      home_cta: 'Check Your Crop',
      home_how: 'How e dey work',
      crop_cashew: 'Cashew',
      crop_cassava: 'Cassava',
      crop_maize: 'Maize',
      crop_tomato: 'Tomato',
      diag_eyebrow: 'Crop Scanner',
      diag_title: 'Check Your Farm Crop',
      diag_sub: 'Snap clear photo of one leaf or fruit. AgriGani go show wetin dey wrong, how to treat am, and nearby agro shops.',
      step_1: 'Snap Photo',
      step_2: 'Farmer Info',
      step_3: 'See Medicine',
      panel_step1: 'Step 1 · Crop Photo',
      chamber_label: 'Tap here to add leaf or fruit photo',
      chamber_sub: 'Cashew · Cassava · Maize · Tomato',
      btn_take_photo: 'Snap Photo',
      btn_choose_photo: 'Pick Photo',
      btn_change_photo: 'Change photo',
      tip_closeup: '✓ 1 leaf close-up',
      tip_light: '✓ Bright daylight',
      tip_steady: '✓ Hold phone steady',
      panel_step2: 'Step 2 · Farmer Info',
      farmer_search_label: 'Find farmer (name, phone, or village)',
      farmer_search_ph: 'Search saved farmers…',
      farmer_select_label: 'Choose farmer',
      farmer_add_opt: '+ Add new farmer',
      farmer_new_btn: '+ New',
      farmer_name_label: 'Farmer full name',
      farmer_phone_label: 'Phone number',
      farmer_loc_label: 'Village / Town / LGA',
      farmer_state_label: 'State',
      farmer_state_opt: 'Select state',
      diag_note: 'We dey reduce photo size automatically to save your data. Result dey save for history.',
      btn_check_crop: 'Check My Crop Now',
      empty_title: 'Ready to check your crop',
      empty_desc: 'Add crop photo and tap Check My Crop Now. Treatment steps and nearby shops go show here.',
      loading_title: 'Dey check your crop photo…',
      loading_sub: 'Abeg wait small seconds…',
      err_title: 'We no fit check dis photo',
      btn_retry: 'Try again',
      rc_healthy: 'Crop Dey Healthy',
      rc_found: 'Wetin We Find',
      btn_listen: 'Hear Result',
      btn_stop: 'Stop',
      btn_share_wa: 'Send for WhatsApp',
      rc_match_unit: 'sure',
      rc_about: 'Wetin dis mean',
      rc_treatment: 'Wetin to do next',
      rc_vendors: 'Where to buy medicine nearby',
      btn_all_vendors: 'See all verified shops',
      rc_disclaimer: 'Na guide be dis — confirm with agric extension officer before you spray chemical.',
      btn_history: 'See saved history',
      btn_new_scan: 'Check another crop',
      guidance_good: 'Good news: your crop dey healthy well-well! Keep taking care of your farm.',
      guidance_high: 'We sure well-well ({pct}%). Follow di treatment steps below or call verified shop.',
      guidance_med: 'E likely be dis problem ({pct}%). Check more leaves and ask extension officer.',
      guidance_low: 'We no too sure ({pct}%). Snap clearer close-up photo for daylight or ask extension officer.',
      no_vendors: 'No verified shop dey your state yet. Tap below to see all shops.',
      no_treatment: 'No treatment guide dey for dis one. Ask agric extension officer.',
      login_title_in: 'Sign in',
      login_title_up: 'Open account',
      login_sub: 'For farmers and field agents. Sign in to check crops and save farm records.',
      login_user: 'Username or phone',
      login_pass: 'Password',
      login_switch_up: 'New here? Open account',
      login_switch_in: 'You get account already? Sign in',
      t_use: 'Use',
      t_apply: 'How to apply',
      t_freq: 'How many times',
      t_dur: 'For how long',
      t_safe: 'Safety',
      t_prev: 'How to prevent am',
      share_header: 'AgriGani Crop Check Result',
      share_farmer: 'Farmer',
      share_condition: 'Crop Problem',
      share_match: 'How sure',
      share_steps: 'Treatment',
      share_shop: 'Nearby Shop',
      spoken_intro: 'AgriGani result',
      btn_gps: 'Use GPS find nearest shop',
      gps_locating: 'Dey find location…',
      gps_ready: 'GPS ready',
      gps_denied: 'No GPS — we go use your state',
      km_away: '{km} km away',
      fb_question: 'Dis result match wetin you dey see for farm?',
      fb_yes: '✓ Yes, e correct',
      fb_no: '✕ E no correct',
      fb_note_ph: 'Optional: wetin be di real problem?',
      fb_send: 'Send',
      fb_saved_yes: 'Thank you! We save am — e dey help AgriGani learn better.',
      fb_saved_no: 'Thank you! Our team go check dis photo improve di model.',
      pwa_title: 'Install AgriGani App',
      pwa_sub: 'Put am for your phone home screen make e open sharp',
      pwa_install: 'Install',
      mode_crop: 'Crop Photo',
      mode_poultry: 'Check Poultry',
      panel_step1_poultry: 'Step 1 · Poultry Signs',
      step_1_poultry: 'Pick Signs',
      btn_check_poultry: 'Check My Poultry',
      p_bird_type: 'Type of chicken',
      p_broiler: 'Broiler',
      p_layer: 'Layer',
      p_local: 'Local fowl',
      p_age: 'How old dem be',
      p_chick: 'Under 2 weeks',
      p_grower: '2 – 6 weeks',
      p_adult: 'Over 6 weeks',
      p_vaccinated: 'You give dem vaccine?',
      p_yes: 'Yes',
      p_no: 'No',
      p_unsure: 'I no sure',
      p_signs_label: 'Tap every sign wey you dey see for your birds',
      sym_bloody: 'Bloody / brown shit',
      sym_green: 'Green watery shit',
      sym_white: 'White watery shit',
      sym_yellow: 'Yellow watery shit',
      sym_neck: 'Twisted neck / weak leg',
      sym_resp: 'Coughing / breathing hard',
      sym_face: 'Swollen face / eyes',
      sym_scabs: 'Sores for comb / beak',
      sym_deaths: 'Birds dey die sudden',
      sym_weak: 'Weak / no dey chop',
      sym_eggs: 'Eggs don drop',
      p_triage_badge: 'Poultry Symptom Check',
      p_urgent_banner: 'URGENT VET ALERT: Serious viral sickness fit dey your farm. Separate sick birds sharp-sharp and call vet clinic below!',
      p_triage_banner: 'Poultry symptom check ({pct}%). Do di biosecurity steps below and confirm with vet doctor before giving drugs.',
      p_biosecurity: 'Farm protection',
      p_vendors_heading: 'Verified vet clinics & agro-vet shops nearby'
    }
  };

  const DISEASE_LOCAL = {
    ha: {
      'Cashew healthy': 'Kaju lafiya lau',
      'Cassava healthy': 'Rogo lafiya lau',
      'Maize healthy': 'Masara lafiya lau',
      'Tomato healthy': 'Tumatir lafiya lau',
      'Cashew anthracnose': 'Cutar baƙar tabo ta kaju (Cashew anthracnose)',
      'Cashew gumosis': 'Cutar ɗankon itacen kaju (Cashew gumosis)',
      'Cashew leaf miner': 'Tsutsar ganyen kaju (Cashew leaf miner)',
      'Cashew red rust': 'Cutar tsatsar ganyen kaju (Cashew red rust)',
      'Cassava bacterial blight': 'Cutar bushewar ganyen rogo (Cassava bacterial blight)',
      'Cassava brown spot': 'Cutar ɗigon ruwan ƙasa ta rogo (Cassava brown spot)',
      'Cassava green mite': 'Ƙananan ƙwarin ganyen rogo (Cassava green mite)',
      'Cassava mosaic': 'Cutar murɗewar ganyen rogo (Cassava mosaic)',
      'Maize fall armyworm': 'Tsutsar masara (Maize fall armyworm)',
      'Maize grasshoper': 'Fara mai cin masara (Maize grasshopper)',
      'Maize leaf beetle': 'Ƙwarin ganyen masara (Maize leaf beetle)',
      'Maize leaf blight': 'Cutar ƙonewar ganyen masara (Maize leaf blight)',
      'Maize leaf spot': 'Cutar ɗigon ganyen masara (Maize leaf spot)',
      'Maize streak virus': 'Cutar layin rawaya ta masara (Maize streak virus)',
      'Tomato leaf blight': 'Cutar ƙonewar ganyen tumatir (Tomato leaf blight)',
      'Tomato leaf curl': 'Cutar murɗewar ganyen tumatir (Tomato leaf curl)',
      'Tomato septoria leaf spot': 'Cutar ɗigon ganyen tumatir (Tomato septoria leaf spot)',
      'Tomato_verticulium_wilt': 'Cutar bushewar tumatir (Tomato verticillium wilt)',
      'Poultry Coccidiosis': 'Cutar jini ta kaji (Poultry Coccidiosis)',
      'Poultry Newcastle Disease': 'Cutar murɗewar wuyan kaji (Newcastle Disease)',
      'Poultry Gumboro (IBD)': 'Cutar Gumboro ta ƙananan kaji (IBD)',
      'Poultry Fowl Typhoid (Salmonella)': 'Cutar zawo mai rawaya ta kaji (Fowl Typhoid)',
      'Poultry Chronic Respiratory Disease (CRD)': 'Cutar tari da haki ta kaji (CRD)',
      'Poultry Fowl Pox': 'Cutar ƙurajen kan kaji (Fowl Pox)'
    },
    pcm: {
      'Cashew healthy': 'Cashew dey healthy',
      'Cassava healthy': 'Cassava dey healthy',
      'Maize healthy': 'Maize dey healthy',
      'Tomato healthy': 'Tomato dey healthy',
      'Maize fall armyworm': 'Army worm dey chop maize (Maize fall armyworm)',
      'Maize grasshoper': 'Grasshopper dey chop maize (Maize grasshopper)',
      'Cassava mosaic': 'Cassava leaf curl virus (Cassava mosaic)',
      'Tomato leaf curl': 'Tomato leaf curl virus (Tomato leaf curl)',
      'Tomato_verticulium_wilt': 'Tomato wilting disease (Tomato verticillium wilt)'
    }
  };

  let currentLang = 'en';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && DICT[saved]) currentLang = saved;
  } catch (_) {}

  function getLang() {
    return currentLang;
  }

  function getSpeechLang() {
    const found = LANGS.find(l => l.code === currentLang);
    return found ? found.speech : 'en-NG';
  }

  function t(key, vars) {
    const table = DICT[currentLang] || DICT.en;
    let str = (table && table[key]) || DICT.en[key] || key;
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(v));
      });
    }
    return str;
  }

  function translateDisease(rawName) {
    if (!rawName) return '—';
    const clean = String(rawName).replace(/_/g, ' ');
    if (currentLang === 'en') return clean;
    const map = DISEASE_LOCAL[currentLang] || {};
    return map[rawName] || map[clean] || clean;
  }

  function apply(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    scope.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.placeholder = t(key);
    });
    document.querySelectorAll('.lang-pill__btn').forEach(btn => {
      const active = btn.dataset.lang === currentLang;
      btn.classList.toggle('is-on', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.documentElement.lang = currentLang === 'ha' ? 'ha' : 'en';
  }

  function setLang(code) {
    if (!DICT[code]) return;
    currentLang = code;
    try { localStorage.setItem(STORAGE_KEY, code); } catch (_) {}
    apply();
    window.dispatchEvent(new CustomEvent('agrigani:langchange', { detail: { lang: code } }));
  }

  function buildSwitcher() {
    const wrap = document.createElement('div');
    wrap.className = 'lang-pill';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Language switcher');
    LANGS.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lang-pill__btn';
      btn.dataset.lang = item.code;
      btn.title = item.name;
      btn.textContent = item.label;
      btn.addEventListener('click', () => setLang(item.code));
      wrap.append(btn);
    });
    return wrap;
  }

  function mountSwitcher() {
    const nav = document.getElementById('nav-links');
    if (nav) {
      const li = document.createElement('li');
      li.className = 'nav__lang-item';
      li.append(buildSwitcher());
      nav.append(li);
    } else {
      const panel = document.querySelector('.account-panel');
      if (panel) {
        const bar = document.createElement('div');
        bar.className = 'account-lang-bar';
        bar.append(buildSwitcher());
        panel.prepend(bar);
      }
    }
    apply();
  }

  window.AgriI18n = { getLang, setLang, getSpeechLang, t, translateDisease, apply };
  mountSwitcher();
})();
