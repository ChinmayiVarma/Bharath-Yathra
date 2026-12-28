-- Bharath Yathra seed data

insert into public.roles (role_name) values
('student'),
('traveller'),
('contributor'),
('verifier'),
('super_admin'),
('govt_admin')
on conflict (role_name) do nothing;

insert into public.destinations (name, state, district) values
('Gandikota', 'Andhra Pradesh', 'YSR Kadapa'),
('Chand Baori Stepwell', 'Rajasthan', 'Dausa'),
('Ziro Valley', 'Arunachal Pradesh', 'Lower Subansiri'),
('Lepakshi Veerabhadra Temple', 'Andhra Pradesh', 'Sri Sathya Sai'),
('Lonar Crater Lake', 'Maharashtra', 'Buldhana'),
('Dhanushkodi Ruins', 'Tamil Nadu', 'Ramanathapuram'),
('Majuli River Island', 'Assam', 'Majuli'),
('Badami Rock-Cut Caves', 'Karnataka', 'Bagalkot');
-- 1 Gandikota
insert into public.quiz_questions
(destination_id, question, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, points)
values
(1,'Which river flows through Gandikota Gorge?','Krishna','Penna (Pennar)','Godavari','Tungabhadra','B','The Penna, also called Pennar, flows through the gorge.','easy',10),
(1,'What does the Telugu word Gandi mean?','Fort','River','Gorge','Hill','C','Gandi means gorge and Kota means fort.','easy',10),
(1,'What does the Telugu word Kota mean?','Fort','Temple','Village','Bridge','A','Kota means fort.','easy',10),
(1,'Gandikota is in which district?','Anantapur','YSR Kadapa','Kurnool','Chittoor','B','Gandikota is in YSR Kadapa district, Andhra Pradesh.','easy',10),
(1,'Gandikota Gorge is popularly called what?','Grand Canyon of India','Niagara of India','Mini Kashmir','Gateway of Rayalaseema','A','It is popularly called the Grand Canyon of India.','easy',10),
(1,'The earliest fort at Gandikota dates back to which year?','1123','1239','1509','1652','A','The Gandikota Kaifiyat dates the ancient fortress to 1123.','medium',10),
(1,'Through which hills does the Penna river cut the Gandikota gorge?','Erramala hills','Nallamala hills','Palani hills','Aravalli hills','A','The gorge is formed between the Erramala hills.','medium',10),
(1,'Which family made Gandikota a major stronghold under Vijayanagara?','Pemmasani Nayakas','Reddy kings','Qutb Shahi family','Mysore Wodeyars','A','The Pemmasani Nayakas developed Gandikota into a major fortified settlement.','medium',10),
(1,'Which two temples are inside Gandikota Fort?','Madhavaraya and Ranganatha','Meenakshi and Brihadeeswara','Virupaksha and Vittala','Kodandarama and Lepakshi','A','Madhavaraya and Ranganatha temples are inside the fort.','easy',10),
(1,'The large granary inside Gandikota Fort was mainly used for what?','Storing food grains','Storing weapons only','Keeping elephants','Minting coins','A','The granary was used to stockpile food during a siege.','medium',10);

insert into public.flashcards
(destination_id, front_text, back_text, category, points)
values
(1,'Where is Gandikota located?','YSR Kadapa district, Andhra Pradesh','Location',2),
(1,'Which river forms Gandikota Gorge?','Penna river, also called Pennar','Geography',2),
(1,'Meaning of Gandikota','Gandi means gorge, Kota means fort in Telugu','Name',2),
(1,'Nickname of Gandikota Gorge','Grand Canyon of India','Geography',2),
(1,'Earliest fort year at Gandikota','1123','History',2),
(1,'Hills around Gandikota Gorge','Erramala hills','Geography',2),
(1,'Rock type of Gandikota canyon','Gandikota quartzite','Geology',2),
(1,'Important temples in Gandikota Fort','Madhavaraya Temple and Ranganatha Temple','Architecture',2),
(1,'Mosque inside Gandikota Fort','Jama Masjid','Architecture',2),
(1,'Who protects Gandikota Fort as a centrally protected monument?','Archaeological Survey of India (ASI)','Heritage',2);
-- 2 Chand Baori
insert into public.quiz_questions
(destination_id, question, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, points)
values
(2,'Chand Baori is located in which village?','Abhaneri','Amer','Pushkar','Mandawa','A','Chand Baori is in Abhaneri village, Dausa district.','easy',10),
(2,'Chand Baori is in which state?','Gujarat','Madhya Pradesh','Rajasthan','Haryana','C','It is in Rajasthan.','easy',10),
(2,'About how many steps does Chand Baori have?','1,500','2,500','3,500','5,000','C','It has about 3,500 narrow symmetrical steps.','easy',10),
(2,'How many storeys deep is Chand Baori?','7','9','11','13','D','The steps descend 13 storeys.','easy',10),
(2,'Chand Baori is traditionally named after which ruler?','Raja Chanda','Maharana Pratap','Raja Man Singh','Akbar','A','It is named after Raja Chanda.','medium',10),
(2,'Raja Chanda belonged to which dynasty?','Nikumbha','Mughal','Maratha','Chola','A','Rajasthan Tourism attributes it to King Chanda of the Nikumbha dynasty.','medium',10),
(2,'Chand Baori was mainly built for what purpose?','Storing and conserving water','Watching enemies','Storing weapons','Royal burials','A','It was built to conserve water and give relief from intense heat.','easy',10),
(2,'On how many sides are the famous steps of Chand Baori?','One side','Two sides','Three sides','Four sides','C','Steps are on three sides, the fourth side has a pavilion.','medium',10),
(2,'What is on the fourth side of Chand Baori?','A multi-storey pavilion','A lake','A fort gate','A market','A','The fourth side has a pavilion with galleries and balconies.','medium',10),
(2,'Which temple adjoins Chand Baori?','Harshat Mata Temple','Karni Mata Temple','Birla Temple','Govind Dev Ji Temple','A','Harshat Mata Temple adjoins the stepwell.','easy',10);

insert into public.flashcards
(destination_id, front_text, back_text, category, points)
values
(2,'Where is Chand Baori?','Abhaneri village, Dausa district, Rajasthan','Location',2),
(2,'What type of structure is Chand Baori?','A stepwell, also called a baori','Architecture',2),
(2,'Number of steps in Chand Baori','About 3,500 steps','Architecture',2),
(2,'Depth levels of Chand Baori','13 storeys','Architecture',2),
(2,'Approximate depth of Chand Baori','About 30 metres, around 100 feet','Architecture',2),
(2,'Who is Chand Baori named after?','Raja Chanda of the Nikumbha dynasty','History',2),
(2,'Century of Chand Baori construction','8th to 9th century CE, commonly dated to 9th century','History',2),
(2,'Main purpose of Chand Baori','Conserve water and provide cool gathering place in heat','Purpose',2),
(2,'Temple beside Chand Baori','Harshat Mata Temple, goddess of joy and happiness','Temple',2),
(2,'Shape of Chand Baori','Inverted or upside-down pyramid, narrowing towards bottom','Architecture',2);
-- 3 Ziro Valley
insert into public.quiz_questions
(destination_id, question, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, points)
values
(3,'Ziro Valley is in which state?','Assam','Arunachal Pradesh','Meghalaya','Nagaland','B','Ziro Valley is in Arunachal Pradesh.','easy',10),
(3,'Ziro Valley is in which district?','Tawang','Lower Subansiri','Papum Pare','West Kameng','B','It is in Lower Subansiri district.','easy',10),
(3,'Which community is native to Ziro Valley?','Apatani','Bodo','Khasi','Mizo','A','Ziro Valley is home to the Apatani people.','easy',10),
(3,'What is special about Apatani farming in Ziro?','Rice and fish are raised in same flooded fields','Only tea is grown','Farming is done only on rooftops','No water is used','A','Apatani practise paddy-cum-fish cultivation.','easy',10),
(3,'What crop is grown on the raised bunds between rice plots?','Wheat','Millet','Cotton','Sugarcane','B','Millet is grown on the raised bunds.','medium',10),
(3,'What is the UNESCO status of Apatani Cultural Landscape?','Inscribed World Heritage Site','On Tentative List since 2014','Removed from UNESCO list','Natural World Heritage Site','B','It was added to UNESCO Tentative List in 2014, not yet inscribed.','medium',10),
(3,'Which Apatani agricultural festival is celebrated in July?','Myoko','Dree','Murung','Losar','B','Dree is the agricultural festival celebrated in July.','medium',10),
(3,'Which Apatani festival in March celebrates friendship between villages?','Dree','Myoko','Bihu','Wangala','B','Myoko celebrates friendship between villages.','medium',10),
(3,'Ziro Festival of Music is generally held in which month?','January','March','July','September','D','Ziro Festival of Music is held in September.','easy',10),
(3,'Indian visitors from outside Arunachal Pradesh generally need which permit?','Inner Line Permit','Passport only','No permit','Driving licence','A','Indian visitors need an Inner Line Permit for Arunachal Pradesh.','easy',10);

insert into public.flashcards
(destination_id, front_text, back_text, category, points)
values
(3,'Where is Ziro Valley?','Lower Subansiri district, Arunachal Pradesh','Location',2),
(3,'Native community of Ziro Valley','Apatani people','Culture',2),
(3,'Famous farming system of Ziro','Paddy-cum-fish cultivation, rice and fish in same fields','Agriculture',2),
(3,'Crop on raised bunds in Ziro fields','Millet','Agriculture',2),
(3,'UNESCO status of Ziro Valley','Apatani Cultural Landscape on Tentative List since 2014','Heritage',2),
(3,'Dree festival','Apatani agricultural festival in July for good harvest','Festival',2),
(3,'Myoko festival','Apatani festival in March celebrating friendship between villages','Festival',2),
(3,'Ziro Festival of Music','Outdoor music festival held in September','Festival',2),
(3,'Permit for Indian visitors to Ziro','Inner Line Permit (ILP)','Travel',2),
(3,'Landscape around Ziro Valley','Rice fields surrounded by pine and bamboo hills','Geography',2);
-- 4 Lepakshi
insert into public.quiz_questions
(destination_id, question, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, points)
values
(4,'Lepakshi Veerabhadra Temple is in which district?','Sri Sathya Sai','YSR Kadapa','Kurnool','Nellore','A','Lepakshi is in Sri Sathya Sai district, Andhra Pradesh.','easy',10),
(4,'Veerabhadra is a fierce form of which god?','Vishnu','Shiva','Brahma','Indra','B','Veerabhadra is a fierce form of Shiva.','easy',10),
(4,'Lepakshi Temple belongs to which architectural period?','Chola','Vijayanagara','Mughal','Gupta','B','It is a 16th century Vijayanagara temple.','easy',10),
(4,'Who built Lepakshi Temple?','Virupanna and Viranna','Harihara and Bukka','Krishnadevaraya alone','Raja Raja Chola','A','Brothers Virupanna and Viranna built it in 1530s.','medium',10),
(4,'Under which Vijayanagara king was Lepakshi built?','Krishnadevaraya','Achyuta Deva Raya','Deva Raya I','Sadasiva Raya','B','It was built during Achyuta Deva Raya reign.','medium',10),
(4,'What is special about Lepakshi hanging pillar?','It rotates','It does not fully rest on floor','It is made of wood','It changes colour','B','A thin cloth or paper can pass under its base.','easy',10),
(4,'Lepakshi temple stands on Kurma Saila, meaning what?','Snake hill','Tortoise hill','Elephant hill','Lion hill','B','Kurma means tortoise, hill is tortoise shaped.','medium',10),
(4,'Famous Lepakshi Nandi is carved from what?','Single granite block','Marble pieces','Bronze','Sandstone blocks joined','A','It is a monolithic granite Nandi, one of largest in India.','easy',10),
(4,'Nagalinga at Lepakshi has how many serpent hoods?','Five','Seven','Nine','Three','B','Seven hooded serpent shelters Shiva linga.','medium',10),
(4,'According to legend, Le Pakshi means what?','Fly away bird','Rise, bird','Sleep, bird','Come, bird','B','Rama told wounded Jatayu, Le Pakshi meaning rise bird.','easy',10);

insert into public.flashcards
(destination_id, front_text, back_text, category, points)
values
(4,'Where is Lepakshi Temple?','Sri Sathya Sai district, Andhra Pradesh','Location',2),
(4,'Main deity of Lepakshi Temple','Veerabhadra, fierce form of Shiva','Temple',2),
(4,'Builders of Lepakshi Temple','Brothers Virupanna and Viranna in 1530s','History',2),
(4,'Empire of Lepakshi Temple','Vijayanagara Empire, Achyuta Deva Raya period','History',2),
(4,'Hanging pillar of Lepakshi','Pillar does not fully touch floor, cloth can pass under','Architecture',2),
(4,'Kurma Saila meaning','Tortoise hill, temple built on tortoise shaped granite hill','Geography',2),
(4,'Lepakshi Nandi','Huge monolithic granite bull, about 27 feet long and 15 feet high','Sculpture',2),
(4,'Nagalinga at Lepakshi','Seven hooded serpent carved from single rock sheltering linga','Sculpture',2),
(4,'Ceiling paintings at Lepakshi','Vijayanagara frescoes of Ramayana, Mahabharata and Puranas','Art',2),
(4,'UNESCO status of Lepakshi','On UNESCO Tentative List since 2022','Heritage',2);
-- 5 Lonar Crater
insert into public.quiz_questions
(destination_id, question, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, points)
values
(5,'Lonar Crater Lake is in which district?','Buldhana','Nashik','Pune','Nagpur','A','Lonar is in Buldhana district, Maharashtra.','easy',10),
(5,'How was Lonar Crater formed?','Volcano eruption','Meteorite impact','Earthquake','River erosion','B','It was formed by hypervelocity meteorite impact.','easy',10),
(5,'Lonar Crater is formed in which rock?','Granite','Sandstone','Basalt','Marble','C','It is formed entirely in Deccan basalt rock.','medium',10),
(5,'Deccan basalt around Lonar is about how old?','65 million years','1 million years','5000 years','500 million years','A','Deccan Traps basalt formed about 65 to 66 million years ago.','medium',10),
(5,'Approximate diameter of Lonar crater rim is?','0.5 km','1.8 km','5 km','10 km','B','Crater rim is about 1.8 km across.','easy',10),
(5,'Lonar Lake water is best described as?','Fresh and sweet','Saline and alkaline','Only acidic','Frozen','B','Lonar is a saline and alkaline soda lake.','easy',10),
(5,'Lonar Lake became Ramsar site in which year?','2000','2010','2020','2024','C','It was designated Ramsar site in 2020.','medium',10),
(5,'Which glass formed by impact helped prove Lonar origin?','Maskelynite','Obsidian','Quartz crystal','Diamond','A','Maskelynite forms under extreme impact pressure.','hard',10),
(5,'Daitya Sudan Temple at Lonar is linked to which god?','Shiva','Vishnu','Surya only','Ganesh','B','Legend links Vishnu defeating demon Lonasura.','medium',10),
(5,'Why did Lonar Lake turn pink in 2020?','Paint in water','Salt loving haloarchaea microbes','Red soil only','Algae from sea','B','Haloarchaea microbes produced pink red pigment.','hard',10);

insert into public.flashcards
(destination_id, front_text, back_text, category, points)
values
(5,'Where is Lonar Crater Lake?','Buldhana district, Maharashtra','Location',2),
(5,'How was Lonar Crater formed?','Meteorite impact in Deccan basalt','Geology',2),
(5,'Rock type of Lonar Crater','Basalt of Deccan Traps, about 65 million years old','Geology',2),
(5,'Size of Lonar Crater','About 1.8 km wide and 150 metres deep','Geology',2),
(5,'Water type of Lonar Lake','Saline and alkaline soda lake','Science',2),
(5,'Ramsar status of Lonar Lake','Ramsar wetland site since 2020','Heritage',2),
(5,'National status of Lonar','National Geo-heritage Monument by Geological Survey of India','Heritage',2),
(5,'Maskelynite at Lonar','Impact glass proving meteorite impact origin','Science',2),
(5,'Daitya Sudan Temple legend','Vishnu defeated demon Lonasura at Lonar','Culture',2),
(5,'Age of Lonar Crater','Disputed, estimates range from about 50000 to 570000 years','Science',2);
-- 6 Dhanushkodi
insert into public.quiz_questions
(destination_id, question, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, points)
values
(6,'Dhanushkodi is in which district?','Ramanathapuram','Madurai','Thanjavur','Kanyakumari','A','Dhanushkodi is in Ramanathapuram district, Tamil Nadu.','easy',10),
(6,'Dhanushkodi is at tip of which island?','Pamban Island','Majuli Island','Elephanta Island','Wheeler Island','A','It is at south eastern tip of Pamban Island.','easy',10),
(6,'Dhanushkodi was destroyed by cyclone in which year?','1947','1964','1984','2004','B','Cyclone destroyed town on night of 22 December 1964.','easy',10),
(6,'After cyclone, government declared Dhanushkodi as what?','Capital city','Unfit for human habitation','Port city','Hill station','B','It was declared ghost town unfit for habitation.','easy',10),
(6,'Before 1964, ferry from Dhanushkodi went to which place in Sri Lanka?','Colombo','Talaimannar','Kandy','Galle','B','Ferry went to Talaimannar in then Ceylon.','medium',10),
(6,'What does Dhanushkodi mean?','End of bow','Start of river','Tip of mountain','Gate of sea','A','Dhanush means bow, Kodi means tip or end.','easy',10),
(6,'Arichal Munai is known for meeting of which waters?','Bay of Bengal and Indian Ocean','Arabian Sea and Bay of Bengal','Ganga and Yamuna','Palk Strait only','A','Bay of Bengal and Indian Ocean meet there.','easy',10),
(6,'Ram Setu is also called what?','Adam''s Bridge','Pamban Bridge','Howrah Bridge','Sea Link','A','Ram Setu chain of shoals is also called Adam''s Bridge.','easy',10),
(6,'Which temple near Dhanushkodi survived 1964 cyclone?','Kothandaramaswamy Temple','Meenakshi Temple','Brihadeeswara Temple','Kapaleeshwarar Temple','A','Kothandaramaswamy Temple survived cyclone.','medium',10),
(6,'Kothandaramaswamy Temple is linked to surrender of whom to Rama?','Ravana','Vibhishana','Kumbhakarna','Indrajit','B','Tradition says Vibhishana surrendered to Rama here.','medium',10);

insert into public.flashcards
(destination_id, front_text, back_text, category, points)
values
(6,'Where is Dhanushkodi?','South eastern tip of Pamban Island, Ramanathapuram, Tamil Nadu','Location',2),
(6,'Why is Dhanushkodi called ghost town?','Destroyed by cyclone on 22 December 1964 and never rebuilt','History',2),
(6,'Meaning of Dhanushkodi','End or tip of bow, linked to Rama bow','Name',2),
(6,'Arichal Munai','Land end point where Bay of Bengal and Indian Ocean meet','Geography',2),
(6,'Ram Setu other name','Adam''s Bridge, chain of limestone shoals towards Sri Lanka','Geography',2),
(6,'Old ferry route from Dhanushkodi','Ferry to Talaimannar in Sri Lanka, then Ceylon','History',2),
(6,'Boat Mail train','Train from Chennai to Dhanushkodi connecting to ferry','History',2),
(6,'Ruins seen in Dhanushkodi','Church, railway station, post office and houses ruins','Ruins',2),
(6,'Kothandaramaswamy Temple','Temple where Vibhishana surrendered to Rama, survived cyclone','Temple',2),
(6,'Nearest town to Dhanushkodi','Rameswaram, about 18 to 20 km away','Travel',2);
-- 7 Majuli
insert into public.quiz_questions
(destination_id, question, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, points)
values
(7,'Majuli Island is in which river?','Ganga','Brahmaputra','Godavari','Mahanadi','B','Majuli is a river island in Brahmaputra, Assam.','easy',10),
(7,'Majuli became India first island district in which year?','2004','2010','2016','2020','C','Majuli became first island district in 2016.','easy',10),
(7,'Satras of Majuli are linked to which saint?','Srimanta Sankardev','Kabir','Tulsidas','Chaitanya only','A','Satras follow Srimanta Sankardev and Madhavdev teachings.','easy',10),
(7,'Satra culture of Majuli is mainly which tradition?','Neo Vaishnavite','Shaivite only','Buddhist','Jain','A','Majuli is centre of Assamese neo Vaishnavite culture.','medium',10),
(7,'Which classical dance is preserved in Majuli satras?','Kathakali','Sattriya','Odissi','Manipuri','B','Sattriya dance originated in satras.','easy',10),
(7,'Samaguri Satra is famous for what?','Mask making','Boat racing','Silk weaving only','Pottery only','A','Samaguri Satra is famous for traditional masks.','easy',10),
(7,'Raas Mahotsav in Majuli celebrates life of whom?','Rama','Krishna','Shiva','Buddha','B','Raas celebrates Krishna life through dance drama.','easy',10),
(7,'Ali Ai Ligang festival is celebrated by which community?','Mising','Apatani','Bodo','Khasi','A','Mising community celebrates Ali Ai Ligang in February.','medium',10),
(7,'Why is Majuli shrinking?','Brahmaputra erosion','Mining','Desertification','Volcano','A','River erosion is washing away island land.','easy',10),
(7,'Ferry to Majuli usually starts from which ghat near Jorhat?','Nimati Ghat','Pandughat','Dhubri Ghat','Tezpur Ghat','A','Ferry from Nimati Ghat near Jorhat to Majuli.','medium',10);

insert into public.flashcards
(destination_id, front_text, back_text, category, points)
values
(7,'Where is Majuli Island?','In Brahmaputra river, Assam','Location',2),
(7,'Special district status of Majuli','India first island district, made in 2016','History',2),
(7,'What are Satras?','Vaishnavite monasteries, cultural and religious centres','Culture',2),
(7,'Founder saint of Satra culture','Srimanta Sankardev, with disciple Madhavdev','Culture',2),
(7,'Classical dance of Majuli','Sattriya dance','Culture',2),
(7,'Samaguri Satra fame','Traditional mask making for Bhaona drama','Craft',2),
(7,'Raas Mahotsav','Festival in November celebrating Krishna life','Festival',2),
(7,'Ali Ai Ligang','Mising spring sowing festival in February','Festival',2),
(7,'Main threat to Majuli','Brahmaputra river erosion and floods','Geography',2),
(7,'UNESCO status of Majuli','On UNESCO Tentative List since 2004','Heritage',2);
-- 8 Badami
insert into public.quiz_questions
(destination_id, question, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty, points)
values
(8,'Badami is in which district?','Bagalkot','Belagavi','Hubballi','Vijayapura','A','Badami is in Bagalkot district, Karnataka.','easy',10),
(8,'Ancient name of Badami was what?','Vatapi','Pattadakal','Aihole','Hampi','A','Badami was ancient Vatapi.','easy',10),
(8,'Badami was capital of which dynasty?','Chola','Early Chalukya','Pallava','Rashtrakuta only','B','Badami was capital of Early Chalukyas.','easy',10),
(8,'Who founded Badami Chalukya dynasty?','Pulakeshin I','Pulakeshin II','Mangalesha','Vikramaditya II','A','Pulakeshin I founded dynasty in 6th century.','medium',10),
(8,'How many main cave temples are at Badami?','Three','Four','Five main','Seven','B','Four main rock cut cave temples.','easy',10),
(8,'Cave 1 at Badami is dedicated to whom?','Vishnu','Shiva','Mahavira','Buddha','B','Cave 1 is Shiva cave.','easy',10),
(8,'Famous Nataraja in Cave 1 has how many arms?','8','12','18','24','C','Dancing Shiva has 18 arms.','easy',10),
(8,'Caves 2 and 3 at Badami are dedicated to whom?','Shiva','Vishnu','Jain Tirthankaras','Surya','B','Caves 2 and 3 are Vishnu caves.','easy',10),
(8,'Largest Badami cave is which?','Cave 1','Cave 2','Cave 3','Cave 4','C','Cave 3 is largest, inscription dated 578 CE.','medium',10),
(8,'Cave 4 at Badami belongs to which religion?','Buddhism','Jainism','Islam','Christianity','B','Cave 4 is Jain cave with Tirthankaras.','easy',10);

insert into public.flashcards
(destination_id, front_text, back_text, category, points)
values
(8,'Where is Badami?','Bagalkot district, Karnataka','Location',2),
(8,'Ancient name of Badami','Vatapi','History',2),
(8,'Dynasty of Badami','Early Chalukyas, capital from 6th century','History',2),
(8,'Founder of Badami Chalukyas','Pulakeshin I','History',2),
(8,'Lake at Badami','Agastya Lake, also called Agastya Tirtha','Geography',2),
(8,'Cave 1 Badami','Shiva cave with 18 armed Nataraja','Caves',2),
(8,'Cave 2 and 3 Badami','Vishnu caves, Varaha Trivikrama Narasimha forms','Caves',2),
(8,'Cave 3 inscription','Mangalesha inscription dated 578 CE','History',2),
(8,'Cave 4 Badami','Jain cave with Mahavira Parshvanatha Bahubali','Caves',2),
(8,'Bhutanatha temples','Shiva temples on east bank of Agastya Lake','Temple',2);
