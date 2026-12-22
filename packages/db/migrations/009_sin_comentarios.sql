-- Las categorías ya no tienen comentarios (se guardan los que había, pero no se muestran).
update categories set allow_comments = false;
alter table categories alter column allow_comments set default false;
