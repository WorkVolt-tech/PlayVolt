-- Step 108c (owner 2026-12-27: "Add another 8 teams"): a third computer team at every tier 1–8 (24 in all).
begin;
select endzone_private.endzone_seed_cpu_team(x.name,x.coach,x.color,x.tier) from (values
 ('Valley Forge Minutemen','Coach Walter Briggs','#6b4e2e',1),('Silver Creek Stallions','Coach Hannah Lindqvist','#8a8f99',2),
 ('Harborview Pirates','Coach Luis Ortega','#22313f',3),('Prairie Fire Mustangs','Coach Callum Reid','#b5482b',4),
 ('Twin Rivers Otters','Coach Amara Okonkwo','#3d7a6b',5),('Iron Mountain Miners','Coach Peter Kowalski','#6d6a3b',6),
 ('Steel City Forge','Coach Grace Donovan','#556270',7),('Golden Coast Sharks','Coach Mateo Ruiz','#c79a2a',8)) x(name,coach,color,tier);
commit;
