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
