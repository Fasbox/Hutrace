-- Permite varios propietarios autorizados. Cada uno solo accede a sus propios datos
-- porque todas las tablas privadas filtran por user_id = auth.uid().
drop index if exists private.authorized_owners_singleton_idx;
alter table private.authorized_owners drop constraint if exists single_authorized_owner;
alter table private.authorized_owners add constraint authorized_owner_user_required check (user_id is not null);
