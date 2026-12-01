-- A user can finish logging even if some meals have unknown nutrition.
begin;

alter table public.daily_records
  drop constraint daily_record_confirmation_shape,
  add constraint daily_record_confirmation_shape check (
    (
      not (data ? 'trainingStatus')
      or (
        jsonb_typeof(data -> 'trainingStatus') = 'string'
        and data ->> 'trainingStatus' in ('unrecorded', 'trained', 'rest')
      )
    )
    and (
      not (data ? 'nutritionComplete')
      or jsonb_typeof(data -> 'nutritionComplete') = 'boolean'
    )
  );

commit;
