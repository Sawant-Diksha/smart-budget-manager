ALTER TABLE swap_rules
 ADD COLUMN estimate_min DECIMAL(14,2) NULL,
 ADD COLUMN estimate_max DECIMAL(14,2) NULL;
UPDATE swap_rules SET estimate_min=5, estimate_max=15 WHERE keyword='chips';
UPDATE swap_rules SET estimate_min=0, estimate_max=20 WHERE keyword='soda';
UPDATE swap_rules SET estimate_min=15, estimate_max=40 WHERE keyword='burger';
UPDATE swap_rules SET estimate_min=5, estimate_max=20 WHERE keyword='biscuit';
