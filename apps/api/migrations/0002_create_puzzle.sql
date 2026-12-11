-- One place for the rule that picks a day's answer, used by the API (a puzzle created on first
-- request) and by the scheduled job (puzzles created ahead), so the two cannot drift apart.
--
-- create_puzzle(mode, date) returns the id of that day's puzzle, creating it if it does not exist.
-- It picks a random answer-eligible game that has not been used in the last p_no_repeat_days days
-- (puzzles already scheduled for later dates count as used), and falls back to any answer-eligible
-- game when all have been. It returns null only when there is no answer-eligible game at all.
-- Safe to call concurrently: the unique (mode, puzzle_date) key means exactly one puzzle is
-- created and every caller gets its id.
create function create_puzzle(p_mode text, p_date date, p_no_repeat_days integer default 365)
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  select id into v_id from puzzle where mode = p_mode and puzzle_date = p_date;
  if found then
    return v_id;
  end if;

  for pass in 1..2 loop
    insert into puzzle (mode, puzzle_date, game_id)
    select p_mode, p_date, g.id
    from game g
    where g.answer_eligible
      and (pass = 2 or not exists (
        select 1 from puzzle p
        where p.game_id = g.id and p.mode = p_mode and p.puzzle_date > p_date - p_no_repeat_days))
    order by random()
    limit 1
    on conflict (mode, puzzle_date) do nothing;

    select id into v_id from puzzle where mode = p_mode and puzzle_date = p_date;
    if found then
      return v_id;
    end if;
  end loop;

  return null;
end;
$$;
