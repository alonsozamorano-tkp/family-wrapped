-- Renombra los integrantes de ejemplo con los nombres reales de la familia (16).
-- Si la base se creó ya con los nombres reales, estos update no hacen nada.
update members set name = 'Alonso Zamorano' where name = 'Integrante 1';
update members set name = 'Martín Zamorano' where name = 'Integrante 2';
update members set name = 'Daniela Lara' where name = 'Integrante 3';
update members set name = 'Rodrigo Zamorano' where name = 'Integrante 4';
update members set name = 'Andres Lopez' where name = 'Integrante 5';
update members set name = 'Antonia Lopez' where name = 'Integrante 6';
update members set name = 'Ignacio Lopez' where name = 'Integrante 7';
update members set name = 'Carolina Lara' where name = 'Integrante 8';
update members set name = 'Leandro Lopez' where name = 'Integrante 9';
update members set name = 'Bastian Saez' where name = 'Integrante 10';
update members set name = 'Bruno Saez' where name = 'Integrante 11';
update members set name = 'Paola Zamorano' where name = 'Integrante 12';
update members set name = 'Mauricio Saez' where name = 'Integrante 13';
update members set name = 'Raquel Moreno' where name = 'Integrante 14';
update members set name = 'Alejandro Lara' where name = 'Integrante 15';
update members set name = 'José Zamorano' where name = 'Integrante 16';
delete from members where name = 'Integrante 17';
