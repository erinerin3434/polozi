-- =====================================================================
-- DEVELOPMENT SEED DATA — NOT FOR PRODUCTION
-- Runs only on `supabase db reset` against a local database.
-- All questions below are ORIGINAL practice questions written for
-- development. They are NOT official exam questions and must be
-- reviewed by a licensed driving instructor before any production use.
-- Every row is flagged is_dev_seed = true.
-- =====================================================================

insert into public.question_sources (id, title, origin, publisher, license_note) values
  ('00000000-0000-0000-0000-00000000a001', 'Polozi.mk original practice content (development seed)', 'original', 'Polozi.mk',
   'Original educational content. Requires review by a qualified instructor before publication in production.');

insert into public.categories (slug, name, description, icon, sort_order) values
  ('traffic-signs', '{"mk":"Сообраќајни знаци","sq":"Shenjat e trafikut","en":"Traffic signs"}',
   '{"mk":"Значење на знаците за опасност, наредби и известување.","sq":"Kuptimi i shenjave të rrezikut, urdhrave dhe njoftimit.","en":"Meaning of warning, regulatory and information signs."}', 'octagon', 10),
  ('right-of-way', '{"mk":"Право на првенство","sq":"E drejta e përparësisë","en":"Right of way"}',
   '{"mk":"Кој поминува прв и зошто.","sq":"Kush kalon i pari dhe pse.","en":"Who goes first and why."}', 'split', 20),
  ('intersections', '{"mk":"Крстосници","sq":"Kryqëzimet","en":"Intersections"}',
   '{"mk":"Семафори, кружни текови и вкрстувања.","sq":"Semaforët, rrethrrotullimet dhe kryqëzimet.","en":"Traffic lights, roundabouts and junctions."}', 'git-merge', 30),
  ('traffic-rules', '{"mk":"Сообраќајни правила","sq":"Rregullat e trafikut","en":"Traffic regulations"}',
   '{"mk":"Престигнување, ленти, сигнализација.","sq":"Parakalimi, korsitë, sinjalizimi.","en":"Overtaking, lanes and signalling."}', 'scale', 40),
  ('speed', '{"mk":"Брзина и растојание","sq":"Shpejtësia dhe distanca","en":"Speed and distance"}',
   '{"mk":"Безбедна брзина, сопирачки пат и растојание.","sq":"Shpejtësia e sigurt, distanca e frenimit dhe e ndjekjes.","en":"Safe speed, braking and following distance."}', 'gauge', 50),
  ('road-markings', '{"mk":"Ознаки на коловозот","sq":"Shenjat horizontale","en":"Road markings"}',
   '{"mk":"Линии, пешачки премини и стоп-линии.","sq":"Vijat, vendkalimet e këmbësorëve dhe vijat e ndalimit.","en":"Lines, crossings and stop lines."}', 'minus', 60),
  ('vehicle-safety', '{"mk":"Безбедност и опрема на возилото","sq":"Siguria dhe pajisjet e automjetit","en":"Safety and vehicle equipment"}',
   '{"mk":"Појаси, гуми, детски седишта.","sq":"Rripat, gomat, ulëset për fëmijë.","en":"Seat belts, tyres and child seats."}', 'shield-check', 70),
  ('driver-responsibilities', '{"mk":"Обврски на возачот","sq":"Detyrimet e shoferit","en":"Driver responsibilities"}',
   '{"mk":"Однесување при незгода, замор, алкохол.","sq":"Sjellja në aksident, lodhja, alkooli.","en":"Collisions, fatigue and alcohol."}', 'user-check', 80),
  ('first-aid', '{"mk":"Прва помош","sq":"Ndihma e parë","en":"First aid"}',
   '{"mk":"Основни постапки до доаѓање на итна помош.","sq":"Veprimet bazë deri në ardhjen e ndihmës së shpejtë.","en":"Basic actions until emergency services arrive."}', 'heart-pulse', 90);

-- Helper used only by this seed file.
create or replace function pg_temp.q(p jsonb) returns void language plpgsql as $$
declare
  qid uuid;
  aid uuid;
  a jsonb;
  pos int := 0;
  loc text;
begin
  insert into public.questions (category_id, difficulty, multiple_correct, image_path, origin, source_id, source_reference,
                                status, review_status, last_verified_at, is_free, is_dev_seed)
  values ((select id from public.categories where slug = p ->> 'cat'), coalesce((p ->> 'd')::int, 2), coalesce((p ->> 'multi')::boolean, false),
          p ->> 'img', 'original', '00000000-0000-0000-0000-00000000a001',
          'DEV SEED — verify against the official curriculum and road traffic law',
          'published', 'approved', null, coalesce((p ->> 'free')::boolean, false), true)
  returning id into qid;
  foreach loc in array array['mk','sq','en'] loop
    insert into public.question_translations (question_id, locale, prompt, explanation)
    values (qid, loc, p -> 'q' ->> loc, coalesce(p -> 'e' ->> loc, ''));
  end loop;
  for a in select * from jsonb_array_elements(p -> 'a') loop
    pos := pos + 1;
    insert into public.answers (question_id, position, is_correct) values (qid, pos, coalesce((a ->> 'ok')::boolean, false)) returning id into aid;
    foreach loc in array array['mk','sq','en'] loop
      insert into public.answer_translations (answer_id, locale, text) values (aid, loc, a ->> loc);
    end loop;
  end loop;
end $$;

-- ---------------- Traffic signs ----------------
select pg_temp.q($j${"cat":"traffic-signs","d":1,"free":true,"img":"sign:stop",
 "q":{"mk":"Што бара од возачот овој знак?","sq":"Çfarë kërkon nga shoferi kjo shenjë?","en":"What does this sign require from the driver?"},
 "e":{"mk":"Знакот „STOP“ бара целосно запирање пред линијата или раскрсницата и пропуштање на сите возила на патот на кој се вклучувате, без разлика дали доаѓаат од лево или десно.","sq":"Shenja „STOP“ kërkon ndalim të plotë para vijës ose kryqëzimit dhe lënien e përparësisë të gjitha automjeteve në rrugën ku hyni, pavarësisht nga drejtimi.","en":"A STOP sign requires a complete stop before the line or junction, and giving way to all vehicles on the road you are entering, whichever side they come from."},
 "a":[{"ok":true,"mk":"Целосно запирање и пропуштање на сите возила на патот на кој се вклучувам","sq":"Ndalim i plotë dhe lënie përparësie të gjitha automjeteve në rrugën ku hyj","en":"Stop completely and give way to all vehicles on the road I am entering"},
      {"mk":"Намалување на брзината, а запирање само ако наидува возило","sq":"Ulje e shpejtësisë dhe ndalim vetëm nëse vjen automjet","en":"Slow down and stop only if a vehicle is approaching"},
      {"mk":"Запирање само ноќе или при лоша видливост","sq":"Ndalim vetëm natën ose me dukshmëri të dobët","en":"Stop only at night or in poor visibility"}]}$j$);

select pg_temp.q($j${"cat":"traffic-signs","d":1,"free":true,"img":"sign:yield",
 "q":{"mk":"Што значи овој знак?","sq":"Çfarë do të thotë kjo shenjë?","en":"What does this sign mean?"},
 "e":{"mk":"Превртениот триаголник значи дека морате да ги пропуштите возилата на патот на кој наидувате. Запирање е потребно само ако е неопходно за да ги пропуштите.","sq":"Trekëndëshi i përmbysur do të thotë se duhet t'u lini përparësinë automjeteve në rrugën ku po hyni. Ndalimi kërkohet vetëm kur është i nevojshëm.","en":"The inverted triangle means you must give way to vehicles on the road you are approaching. You only need to stop if that is necessary to give way."},
 "a":[{"ok":true,"mk":"Задолжително пропуштање на возилата на патот на кој наидувам","sq":"Detyrim për t'u lënë përparësinë automjeteve në rrugën ku hyj","en":"Give way to vehicles on the road I am approaching"},
      {"mk":"Имам првенство на минување","sq":"Kam përparësi kalimi","en":"I have priority"},
      {"mk":"Забрането влегување за сите возила","sq":"Ndalohet hyrja për të gjitha automjetet","en":"No entry for all vehicles"}]}$j$);

select pg_temp.q($j${"cat":"traffic-signs","d":1,"img":"sign:priority-road",
 "q":{"mk":"Што означува овој знак?","sq":"Çfarë tregon kjo shenjë?","en":"What does this sign indicate?"},
 "e":{"mk":"Жолтиот ромб со бел раб означува пат со првенство. Возилата од споредните патишта треба да ве пропуштат, освен ако со друг знак не е поинаку одредено.","sq":"Rombi i verdhë me buzë të bardhë tregon rrugë me përparësi. Automjetet nga rrugët dytësore duhet t'ju lënë përparësinë, përveç nëse përcaktohet ndryshe me shenjë tjetër.","en":"The yellow diamond with a white border marks a priority road. Vehicles from side roads must give way to you, unless another sign states otherwise."},
 "a":[{"ok":true,"mk":"Се движам по пат со првенство","sq":"Lëviz në rrugë me përparësi","en":"I am on a priority road"},
      {"mk":"Крај на патот со првенство","sq":"Fundi i rrugës me përparësi","en":"End of the priority road"},
      {"mk":"Опасност од лизгав коловоз","sq":"Rrezik nga rruga e rrëshqitshme","en":"Danger: slippery road"}]}$j$);

select pg_temp.q($j${"cat":"traffic-signs","d":1,"img":"sign:end-priority",
 "q":{"mk":"Што означува овој знак?","sq":"Çfarë tregon kjo shenjë?","en":"What does this sign indicate?"},
 "e":{"mk":"Прецртаниот жолт ромб означува крај на патот со првенство. Од тоа место повторно се применуваат општите правила или знаците на следната крстосница.","sq":"Rombi i verdhë i vizatuar tregon fundin e rrugës me përparësi. Prej aty zbatohen sërish rregullat e përgjithshme ose shenjat në kryqëzimin e ardhshëm.","en":"The crossed-out yellow diamond marks the end of the priority road. From there, the general rules or the signs at the next junction apply again."},
 "a":[{"ok":true,"mk":"Крај на патот со првенство","sq":"Fundi i rrugës me përparësi","en":"End of the priority road"},
      {"mk":"Почеток на патот со првенство","sq":"Fillimi i rrugës me përparësi","en":"Start of the priority road"},
      {"mk":"Забрана за престигнување","sq":"Ndalohet parakalimi","en":"No overtaking"}]}$j$);

select pg_temp.q($j${"cat":"traffic-signs","d":1,"img":"sign:no-entry",
 "q":{"mk":"Што значи овој знак?","sq":"Çfarë do të thotë kjo shenjë?","en":"What does this sign mean?"},
 "e":{"mk":"Црвениот круг со бела хоризонтална линија забранува влегување на сите возила во таа насока. Најчесто стои на излезот од еднонасочна улица.","sq":"Rrethi i kuq me vijë të bardhë horizontale ndalon hyrjen e të gjitha automjeteve në atë drejtim. Zakonisht vendoset në daljen e rrugës njëkahëshe.","en":"A red circle with a white horizontal bar prohibits all vehicles from entering in that direction. It is typically placed at the exit end of a one-way street."},
 "a":[{"ok":true,"mk":"Забрането влегување за сите возила во оваа насока","sq":"Ndalohet hyrja për të gjitha automjetet në këtë drejtim","en":"No entry for all vehicles in this direction"},
      {"mk":"Еднонасочна улица во мојата насока","sq":"Rrugë njëkahëshe në drejtimin tim","en":"One-way street in my direction"},
      {"mk":"Забрането паркирање","sq":"Ndalohet parkimi","en":"No parking"}]}$j$);

-- ---------------- Right of way ----------------
select pg_temp.q($j${"cat":"right-of-way","d":1,"free":true,
 "q":{"mk":"На крстосница без знаци, семафор или полицаец, на кое возило морате да му дадете првенство?","sq":"Në kryqëzim pa shenja, semafor ose polic, cilit automjet duhet t'i lini përparësinë?","en":"At a junction with no signs, lights or police officer, which vehicle must you give way to?"},
 "e":{"mk":"Кога нема друга регулација, се применува правилото на десна страна: го пропуштате возилото што наидува од вашата десна страна.","sq":"Kur nuk ka rregullim tjetër, zbatohet rregulli i së djathtës: i lini përparësinë automjetit që vjen nga e djathta juaj.","en":"Without other regulation, the right-hand rule applies: give way to the vehicle approaching from your right."},
 "a":[{"ok":true,"mk":"На возилото што наидува од мојата десна страна","sq":"Automjetit që vjen nga e djathta ime","en":"The vehicle approaching from my right"},
      {"mk":"На возилото што наидува од мојата лева страна","sq":"Automjetit që vjen nga e majta ime","en":"The vehicle approaching from my left"},
      {"mk":"На поголемото возило","sq":"Automjetit më të madh","en":"The larger vehicle"}]}$j$);

select pg_temp.q($j${"cat":"right-of-way","d":1,"free":true,
 "q":{"mk":"Ви се приближува возило на итна помош со вклучени сини светла и звучен сигнал. Што правите?","sq":"Po ju afrohet automjet i ndihmës së shpejtë me drita blu dhe sirenë të ndezura. Çfarë bëni?","en":"An ambulance approaches with blue lights and siren on. What do you do?"},
 "e":{"mk":"Возилата со првенство (со вклучени посебни светлосни и звучни сигнали) мора да се пропуштат. Безбедно се тргнувате настрана и не го попречувате нивното движење.","sq":"Automjetet me përparësi (me sinjale të veçanta drite dhe zëri të ndezura) duhet të lihen të kalojnë. Mënjanoheni në mënyrë të sigurt dhe nuk ua pengoni lëvizjen.","en":"Vehicles with priority (with special light and sound signals on) must be let through. Move aside safely and do not obstruct them."},
 "a":[{"ok":true,"mk":"Безбедно се тргнувам настрана и го пропуштам","sq":"Mënjanohem në mënyrë të sigurt dhe e lë të kalojë","en":"Move aside safely and let it pass"},
      {"mk":"Продолжувам, бидејќи сум на пат со првенство","sq":"Vazhdoj, sepse jam në rrugë me përparësi","en":"Continue, because I am on a priority road"},
      {"mk":"Забрзувам за да се оддалечам пред него","sq":"Përshpejtoj për t'u larguar para tij","en":"Speed up to stay ahead of it"}]}$j$);

select pg_temp.q($j${"cat":"right-of-way","d":2,
 "q":{"mk":"Скршнувате лево на крстосница без знаци. Од спротивната насока доаѓа возило што продолжува право. Кој поминува прв?","sq":"Po ktheheni majtas në kryqëzim pa shenja. Nga drejtimi i kundërt vjen automjet që vazhdon drejt. Kush kalon i pari?","en":"You are turning left at an unmarked junction. An oncoming vehicle is going straight ahead. Who goes first?"},
 "e":{"mk":"Возачот што скршнува лево мора да ги пропушти возилата што доаѓаат од спротивната насока и продолжуваат право или скршнуваат десно.","sq":"Shoferi që kthehet majtas duhet t'u lërë përparësinë automjeteve që vijnë nga drejtimi i kundërt dhe vazhdojnë drejt ose kthehen djathtas.","en":"A driver turning left must give way to oncoming vehicles going straight ahead or turning right."},
 "a":[{"ok":true,"mk":"Возилото што доаѓа од спротивната насока","sq":"Automjeti që vjen nga drejtimi i kundërt","en":"The oncoming vehicle"},
      {"mk":"Јас, бидејќи навремено вклучив покажувач","sq":"Unë, sepse ndeza sinjalin në kohë","en":"Me, because I signalled in time"},
      {"mk":"Возилото што прво пристигнало","sq":"Automjeti që mbërriti i pari","en":"Whichever vehicle arrived first"}]}$j$);

select pg_temp.q($j${"cat":"right-of-way","d":2,
 "q":{"mk":"Знаците на овластен полицаец се разликуваат од светлото на семафорот. Кого следите?","sq":"Shenjat e policit të autorizuar ndryshojnë nga drita e semaforit. Kë ndiqni?","en":"An authorised police officer's signals differ from the traffic light. Which do you follow?"},
 "e":{"mk":"Знаците и наредбите на овластено лице имаат предност пред светлосните сигнали, сообраќајните знаци и општите правила.","sq":"Shenjat dhe urdhrat e personit të autorizuar kanë përparësi ndaj sinjaleve të dritës, shenjave të trafikut dhe rregullave të përgjithshme.","en":"Signals and instructions from an authorised person take precedence over traffic lights, signs and general rules."},
 "a":[{"ok":true,"mk":"Знаците на полицаецот","sq":"Shenjat e policit","en":"The police officer's signals"},
      {"mk":"Светлото на семафорот","sq":"Dritën e semaforit","en":"The traffic light"},
      {"mk":"Сообраќајниот знак","sq":"Shenjën e trafikut","en":"The traffic sign"}]}$j$);

-- ---------------- Intersections ----------------
select pg_temp.q($j${"cat":"intersections","d":2,"free":true,
 "q":{"mk":"На семафорот трепка жолто светло. Што значи тоа?","sq":"Në semafor pulson drita e verdhë. Çfarë do të thotë kjo?","en":"The traffic light is flashing amber. What does this mean?"},
 "e":{"mk":"Трепкачкото жолто светло предупредува на зголемено внимание. Минувањето се регулира со сообраќајните знаци, а ако ги нема – со општите правила за првенство.","sq":"Drita e verdhë që pulson paralajmëron për kujdes të shtuar. Kalimi rregullohet me shenjat e trafikut, e nëse mungojnë – me rregullat e përgjithshme të përparësisë.","en":"A flashing amber light warns you to take extra care. Priority is then decided by the signs, or by the general right-of-way rules if there are none."},
 "a":[{"ok":true,"mk":"Минувам со зголемено внимание според знаците и правилата за првенство","sq":"Kaloj me kujdes të shtuar sipas shenjave dhe rregullave të përparësisë","en":"Proceed with extra care, following the signs and right-of-way rules"},
      {"mk":"Задолжително запирање","sq":"Ndalim i detyrueshëm","en":"I must stop"},
      {"mk":"Имам првенство пред сите","sq":"Kam përparësi ndaj të gjithëve","en":"I have priority over everyone"}]}$j$);

select pg_temp.q($j${"cat":"intersections","d":2,
 "q":{"mk":"Имате зелено светло, но сообраќајот зад крстосницата е заглавен. Што правите?","sq":"Keni dritë jeshile, por trafiku pas kryqëzimit është bllokuar. Çfarë bëni?","en":"You have a green light, but traffic beyond the junction is backed up. What do you do?"},
 "e":{"mk":"Не смеете да влезете во крстосницата ако е веројатно дека ќе останете во неа и ќе го попречите сообраќајот од другите правци, дури и на зелено.","sq":"Nuk duhet të hyni në kryqëzim nëse ka gjasa të mbeteni brenda tij dhe të pengoni trafikun nga drejtimet e tjera, edhe me dritë jeshile.","en":"You must not enter the junction if you are likely to be stuck in it and block cross traffic, even on green."},
 "a":[{"ok":true,"mk":"Чекам пред крстосницата додека не се ослободи простор зад неа","sq":"Pres para kryqëzimit derisa të lirohet hapësira pas tij","en":"Wait before the junction until there is space beyond it"},
      {"mk":"Влегувам, бидејќи зеленото ми дава право","sq":"Hyj, sepse jeshilja më jep të drejtë","en":"Enter, because green gives me the right to"},
      {"mk":"Користам звучен сигнал за да се помрднат возилата","sq":"Përdor borinë që të lëvizin automjetet","en":"Use the horn so vehicles move along"}]}$j$);

select pg_temp.q($j${"cat":"intersections","d":2,"img":"sign:roundabout",
 "q":{"mk":"Пристигнувате на кружен тек каде на влезот има знак „Пропушти ги возилата на патот со првенство“. Кој има првенство?","sq":"Mbërrini në rrethrrotullim ku në hyrje ka shenjën „Lëri përparësinë automjeteve në rrugën me përparësi“. Kush ka përparësi?","en":"You reach a roundabout with a give-way sign at the entry. Who has priority?"},
 "e":{"mk":"Со знак за пропуштање на влезот, возилата што веќе се движат во кружниот тек имаат првенство пред возилата што влегуваат.","sq":"Me shenjë lënie përparësie në hyrje, automjetet që tashmë lëvizin në rrethrrotullim kanë përparësi ndaj atyre që hyjnë.","en":"With a give-way sign at the entry, vehicles already circulating in the roundabout have priority over vehicles entering."},
 "a":[{"ok":true,"mk":"Возилата што веќе се во кружниот тек","sq":"Automjetet që tashmë janë në rrethrrotullim","en":"Vehicles already in the roundabout"},
      {"mk":"Возилата што влегуваат во кружниот тек","sq":"Automjetet që hyjnë në rrethrrotullim","en":"Vehicles entering the roundabout"},
      {"mk":"Најголемото возило","sq":"Automjeti më i madh","en":"The largest vehicle"}]}$j$);

select pg_temp.q($j${"cat":"intersections","d":1,
 "q":{"mk":"Скршнувате десно, а пешаци ја преминуваат улицата во која влегувате. Што правите?","sq":"Po ktheheni djathtas dhe këmbësorët po kalojnë rrugën ku hyni. Çfarë bëni?","en":"You are turning right and pedestrians are crossing the road you are turning into. What do you do?"},
 "e":{"mk":"При скршнување морате да ги пропуштите пешаците што ја преминуваат улицата во која влегувате.","sq":"Gjatë kthimit duhet t'u lini përparësinë këmbësorëve që kalojnë rrugën ku hyni.","en":"When turning, you must give way to pedestrians crossing the road you are turning into."},
 "a":[{"ok":true,"mk":"Ги пропуштам пешаците","sq":"U lë përparësinë këmbësorëve","en":"Give way to the pedestrians"},
      {"mk":"Продолжувам, пешаците треба да почекаат","sq":"Vazhdoj, këmbësorët duhet të presin","en":"Continue; the pedestrians should wait"},
      {"mk":"Користам звучен сигнал и продолжувам полека","sq":"Përdor borinë dhe vazhdoj ngadalë","en":"Sound the horn and continue slowly"}]}$j$);

-- ---------------- Traffic regulations ----------------
select pg_temp.q($j${"cat":"traffic-rules","d":1,"free":true,
 "q":{"mk":"Од која страна по правило се престигнува?","sq":"Nga cila anë bëhet zakonisht parakalimi?","en":"On which side do you normally overtake?"},
 "e":{"mk":"Во десностраниот сообраќај се престигнува од лева страна. Исклучоци постојат, на пример кога возилото напред скршнува лево.","sq":"Në trafikun me drejtim të djathtë parakalohet nga e majta. Ka përjashtime, p.sh. kur automjeti përpara kthehet majtas.","en":"In right-hand traffic you overtake on the left. Exceptions exist, for example when the vehicle ahead is turning left."},
 "a":[{"ok":true,"mk":"Од лева страна","sq":"Nga e majta","en":"On the left"},
      {"mk":"Од десна страна","sq":"Nga e djathta","en":"On the right"},
      {"mk":"Од која било страна, ако има простор","sq":"Nga cilado anë, nëse ka hapësirë","en":"Either side, if there is space"}]}$j$);

select pg_temp.q($j${"cat":"traffic-rules","d":1,"free":true,
 "q":{"mk":"Дали смеете да користите мобилен телефон во рака додека возите?","sq":"A lejohet të përdorni telefonin celular në dorë gjatë drejtimit?","en":"May you use a hand-held mobile phone while driving?"},
 "e":{"mk":"Користењето мобилен телефон во рака за време на возење не е дозволено. Тоа ја одвлекува вниманието и значително го зголемува ризикот од незгода.","sq":"Përdorimi i telefonit celular në dorë gjatë drejtimit nuk lejohet. Ai e shpërqendron vëmendjen dhe rrit ndjeshëm rrezikun e aksidentit.","en":"Using a hand-held phone while driving is not allowed. It distracts you and significantly increases the risk of a collision."},
 "a":[{"ok":true,"mk":"Не","sq":"Jo","en":"No"},
      {"mk":"Да, при мала брзина","sq":"Po, me shpejtësi të ulët","en":"Yes, at low speed"},
      {"mk":"Да, ако разговорот е краток","sq":"Po, nëse biseda është e shkurtër","en":"Yes, if the call is short"}]}$j$);

select pg_temp.q($j${"cat":"traffic-rules","d":2,
 "q":{"mk":"На пат со повеќе ленти во вашата насока, која лента вообичаено ја користите?","sq":"Në rrugë me disa korsi në drejtimin tuaj, cilën korsi përdorni zakonisht?","en":"On a road with several lanes in your direction, which lane do you normally use?"},
 "e":{"mk":"Вообичаено се вози во десната лента, а другите се користат за престигнување или подготовка за скршнување.","sq":"Zakonisht lëvizet në korsinë e djathtë, ndërsa të tjerat përdoren për parakalim ose përgatitje për kthim.","en":"You normally drive in the right-hand lane and use the others for overtaking or preparing to turn."},
 "a":[{"ok":true,"mk":"Десната лента, а другите за престигнување","sq":"Korsinë e djathtë, të tjerat për parakalim","en":"The right lane, using the others to overtake"},
      {"mk":"Левата лента, бидејќи е најбрза","sq":"Korsinë e majtë, sepse është më e shpejta","en":"The left lane, because it is fastest"},
      {"mk":"Која било лента, без ограничување","sq":"Cilëndo korsi, pa kufizim","en":"Any lane, without restriction"}]}$j$);

select pg_temp.q($j${"cat":"traffic-rules","d":2,"multi":true,
 "q":{"mk":"Што треба да направите пред да ја смените лентата? (повеќе точни одговори)","sq":"Çfarë duhet të bëni para se të ndërroni korsinë? (disa përgjigje të sakta)","en":"What must you do before changing lanes? (more than one correct answer)"},
 "e":{"mk":"Пред промена на лентата ги проверувате ретровизорите и мртвиот агол и навремено вклучувате покажувач. Нагло забрзување не е дел од безбедната постапка.","sq":"Para ndërrimit të korsisë kontrolloni pasqyrat dhe këndin e vdekur dhe ndizni sinjalin në kohë. Përshpejtimi i papritur nuk është pjesë e procedurës së sigurt.","en":"Before changing lanes, check your mirrors and blind spot and signal in good time. Sudden acceleration is not part of a safe lane change."},
 "a":[{"ok":true,"mk":"Ги проверувам ретровизорите","sq":"Kontrolloj pasqyrat","en":"Check the mirrors"},
      {"ok":true,"mk":"Го проверувам мртвиот агол","sq":"Kontrolloj këndin e vdekur","en":"Check the blind spot"},
      {"ok":true,"mk":"Навремено вклучувам покажувач на насока","sq":"Ndez sinjalin e drejtimit në kohë","en":"Signal in good time"},
      {"mk":"Нагло забрзувам","sq":"Përshpejtoj papritur","en":"Accelerate sharply"}]}$j$);

-- ---------------- Speed and distance ----------------
select pg_temp.q($j${"cat":"speed","d":2,"free":true,"multi":true,
 "q":{"mk":"На што треба да ја прилагодите брзината? (повеќе точни одговори)","sq":"Me çfarë duhet ta përshtatni shpejtësinë? (disa përgjigje të sakta)","en":"What must you adapt your speed to? (more than one correct answer)"},
 "e":{"mk":"Брзината се прилагодува на состојбата на патот и времето, видливоста и густината на сообраќајот – и тоа во рамки на дозволеното ограничување. Брзината на возилото зад вас не е причина да возите побрзо.","sq":"Shpejtësia përshtatet me gjendjen e rrugës dhe motit, dukshmërinë dhe dendësinë e trafikut – brenda kufirit të lejuar. Shpejtësia e automjetit pas jush nuk është arsye për të ecur më shpejt.","en":"Adapt your speed to road and weather conditions, visibility and traffic density, always within the speed limit. The speed of the vehicle behind you is no reason to drive faster."},
 "a":[{"ok":true,"mk":"Состојбата на патот и временските услови","sq":"Gjendjen e rrugës dhe kushtet e motit","en":"Road and weather conditions"},
      {"ok":true,"mk":"Видливоста","sq":"Dukshmërinë","en":"Visibility"},
      {"ok":true,"mk":"Густината на сообраќајот","sq":"Dendësinë e trafikut","en":"Traffic density"},
      {"mk":"Брзината на возилото зад мене","sq":"Shpejtësinë e automjetit pas meje","en":"The speed of the vehicle behind me"}]}$j$);

select pg_temp.q($j${"cat":"speed","d":1,
 "q":{"mk":"Каков е сопирачкиот пат на мокар коловоз во споредба со сув?","sq":"Si është distanca e frenimit në rrugë të lagur krahasuar me të thatë?","en":"How does braking distance on a wet road compare with a dry road?"},
 "e":{"mk":"На мокар коловоз прилепувањето на гумите е помало, па сопирачкиот пат е подолг. Затоа треба да возите побавно и да држите поголемо растојание.","sq":"Në rrugë të lagur ngjitja e gomave është më e vogël, prandaj distanca e frenimit është më e gjatë. Duhet të ecni më ngadalë dhe të mbani distancë më të madhe.","en":"On a wet road tyre grip is lower, so braking distance is longer. Drive more slowly and keep a larger gap."},
 "a":[{"ok":true,"mk":"Подолг","sq":"Më e gjatë","en":"Longer"},
      {"mk":"Ист","sq":"E njëjtë","en":"The same"},
      {"mk":"Пократок","sq":"Më e shkurtër","en":"Shorter"}]}$j$);

select pg_temp.q($j${"cat":"speed","d":3,
 "q":{"mk":"Ако брзината ја зголемите двојно, приближно колку пати се зголемува сопирачкиот пат?","sq":"Nëse shpejtësinë e dyfishoni, përafërsisht sa herë rritet distanca e frenimit?","en":"If you double your speed, roughly how many times longer does the braking distance become?"},
 "e":{"mk":"Сопирачкиот пат расте со квадратот на брзината: двојно поголема брзина значи приближно четирипати подолг сопирачки пат.","sq":"Distanca e frenimit rritet me katrorin e shpejtësisë: shpejtësi dyfish do të thotë distancë frenimi afërsisht katër herë më e gjatë.","en":"Braking distance grows with the square of speed: doubling your speed makes it roughly four times longer."},
 "a":[{"ok":true,"mk":"Околу четири пати","sq":"Rreth katër herë","en":"About four times"},
      {"mk":"Околу два пати","sq":"Rreth dy herë","en":"About twice"},
      {"mk":"Не се менува","sq":"Nuk ndryshon","en":"It does not change"}]}$j$);

select pg_temp.q($j${"cat":"speed","d":1,
 "q":{"mk":"Какво растојание треба да држите од возилото пред вас?","sq":"Çfarë distance duhet të mbani nga automjeti përpara jush?","en":"What gap should you keep from the vehicle in front?"},
 "e":{"mk":"Растојанието треба да ви овозможи безбедно да запрете ако возилото пред вас нагло закочи.","sq":"Distanca duhet t'ju lejojë të ndaloni në mënyrë të sigurt nëse automjeti përpara frenon papritur.","en":"The gap must let you stop safely if the vehicle in front brakes suddenly."},
 "a":[{"ok":true,"mk":"Доволно за безбедно запирање ако тоа нагло закочи","sq":"Mjaftueshëm për ndalim të sigurt nëse ai frenon papritur","en":"Enough to stop safely if it brakes suddenly"},
      {"mk":"Што помало, за да не влегуваат други возила","sq":"Sa më e vogël, që të mos futen automjete të tjera","en":"As small as possible so others cannot cut in"},
      {"mk":"Растојанието не е важно ако сопирачките се исправни","sq":"Distanca nuk ka rëndësi nëse frenat janë në rregull","en":"The gap does not matter if my brakes work"}]}$j$);

-- ---------------- Road markings ----------------
select pg_temp.q($j${"cat":"road-markings","d":1,"free":true,
 "q":{"mk":"Што значи непрекината бела линија по средината на коловозот?","sq":"Çfarë do të thotë vija e bardhë e pandërprerë në mes të rrugës?","en":"What does a continuous white line along the middle of the road mean?"},
 "e":{"mk":"Непрекинатата линија не смее да се преминува ниту да се вози по неа.","sq":"Vija e pandërprerë nuk lejohet të kalohet as të ecet mbi të.","en":"A continuous line must not be crossed or driven on."},
 "a":[{"ok":true,"mk":"Не смее да се преминува ниту да се вози по неа","sq":"Nuk lejohet të kalohet as të ecet mbi të","en":"It must not be crossed or driven on"},
      {"mk":"Смее да се премине при престигнување","sq":"Lejohet të kalohet gjatë parakalimit","en":"It may be crossed to overtake"},
      {"mk":"Ги одвојува само велосипедските ленти","sq":"Ndan vetëm korsitë e biçikletave","en":"It only separates cycle lanes"}]}$j$);

select pg_temp.q($j${"cat":"road-markings","d":1,
 "q":{"mk":"Што значи испрекината линија по средината на коловозот?","sq":"Çfarë do të thotë vija e ndërprerë në mes të rrugës?","en":"What does a broken line along the middle of the road mean?"},
 "e":{"mk":"Испрекинатата линија смее да се премине кога тоа е безбедно, на пример при престигнување или скршнување.","sq":"Vija e ndërprerë lejohet të kalohet kur është e sigurt, p.sh. për parakalim ose kthim.","en":"A broken line may be crossed when safe, for example to overtake or turn."},
 "a":[{"ok":true,"mk":"Смее да се премине кога е безбедно","sq":"Lejohet të kalohet kur është e sigurt","en":"It may be crossed when it is safe"},
      {"mk":"Никогаш не смее да се премине","sq":"Nuk lejohet të kalohet kurrë","en":"It must never be crossed"},
      {"mk":"Означува место за паркирање","sq":"Tregon vend parkimi","en":"It marks a parking area"}]}$j$);

select pg_temp.q($j${"cat":"road-markings","d":1,
 "q":{"mk":"Пред пешачки премин („зебра“) пешак стапнува на коловозот. Што правите?","sq":"Para vendkalimit të këmbësorëve („zebra“) një këmbësor hyn në rrugë. Çfarë bëni?","en":"A pedestrian steps onto a zebra crossing ahead. What do you do?"},
 "e":{"mk":"На обележан пешачки премин морате да ги пропуштите пешаците што се на преминот или стапнуваат на него, запирајќи ако е потребно.","sq":"Në vendkalim të shënuar duhet t'u lini përparësinë këmbësorëve që janë mbi të ose po hyjnë, duke ndaluar nëse duhet.","en":"At a marked crossing you must give way to pedestrians on it or stepping onto it, stopping if necessary."},
 "a":[{"ok":true,"mk":"Запирам и го пропуштам пешакот","sq":"Ndaloj dhe e lë këmbësorin të kalojë","en":"Stop and let the pedestrian cross"},
      {"mk":"Продолжувам ако пешакот не е на мојата лента","sq":"Vazhdoj nëse këmbësori nuk është në korsinë time","en":"Continue if the pedestrian is not in my lane"},
      {"mk":"Користам звучен сигнал како предупредување","sq":"Përdor borinë si paralajmërim","en":"Sound the horn as a warning"}]}$j$);

select pg_temp.q($j${"cat":"road-markings","d":1,
 "q":{"mk":"Каде запирате на крстосница со знак „STOP“ и стоп-линија?","sq":"Ku ndaloni në kryqëzim me shenjë „STOP“ dhe vijë ndalimi?","en":"Where do you stop at a junction with a STOP sign and a stop line?"},
 "e":{"mk":"Запирате пред стоп-линијата. Ако од таму немате прегледност, внимателно се придвижувате напред за да ја проверите крстосницата.","sq":"Ndaloni para vijës së ndalimit. Nëse nga aty nuk keni pamje, lëvizni me kujdes përpara për të kontrolluar kryqëzimin.","en":"Stop before the stop line. If you cannot see from there, edge forward carefully to check the junction."},
 "a":[{"ok":true,"mk":"Пред стоп-линијата","sq":"Para vijës së ndalimit","en":"Before the stop line"},
      {"mk":"Над стоп-линијата","sq":"Mbi vijën e ndalimit","en":"On the stop line"},
      {"mk":"Во средината на крстосницата","sq":"Në mes të kryqëzimit","en":"In the middle of the junction"}]}$j$);

-- ---------------- Vehicle safety ----------------
select pg_temp.q($j${"cat":"vehicle-safety","d":1,"free":true,
 "q":{"mk":"Кој треба да носи безбедносен појас?","sq":"Kush duhet të vendosë rripin e sigurisë?","en":"Who must wear a seat belt?"},
 "e":{"mk":"Безбедносниот појас го носат возачот и сите патници на седиштата што се опремени со појас – и напред и назад.","sq":"Rripin e sigurisë e vendosin shoferi dhe të gjithë pasagjerët në ulëset që kanë rrip – përpara dhe prapa.","en":"The driver and all passengers on seats fitted with belts must wear them, front and rear."},
 "a":[{"ok":true,"mk":"Возачот и сите патници на седишта со појас","sq":"Shoferi dhe të gjithë pasagjerët në ulëse me rrip","en":"The driver and all passengers on seats with belts"},
      {"mk":"Само возачот","sq":"Vetëm shoferi","en":"Only the driver"},
      {"mk":"Само патниците на предните седишта","sq":"Vetëm pasagjerët në ulëset e përparme","en":"Only front-seat occupants"}]}$j$);

select pg_temp.q($j${"cat":"vehicle-safety","d":2,
 "q":{"mk":"Што е последица од истрошен профил на гумите?","sq":"Cila është pasoja e profilit të konsumuar të gomave?","en":"What is a consequence of worn tyre tread?"},
 "e":{"mk":"Истрошениот профил го намалува прилепувањето, особено на мокар коловоз, и го зголемува ризикот од лизгање (аквапланинг).","sq":"Profili i konsumuar ul ngjitjen, sidomos në rrugë të lagur, dhe rrit rrezikun e rrëshqitjes (akuaplanimi).","en":"Worn tread reduces grip, especially on wet roads, and increases the risk of aquaplaning."},
 "a":[{"ok":true,"mk":"Помало прилепување, особено на мокар коловоз","sq":"Ngjitje më e vogël, sidomos në rrugë të lagur","en":"Less grip, especially on wet roads"},
      {"mk":"Пократок сопирачки пат","sq":"Distancë frenimi më e shkurtër","en":"Shorter braking distance"},
      {"mk":"Помала потрошувачка на гориво без никаков ризик","sq":"Konsum më i ulët karburanti pa asnjë rrezik","en":"Lower fuel use with no risk"}]}$j$);

select pg_temp.q($j${"cat":"vehicle-safety","d":2,
 "q":{"mk":"Која е улогата на правилно наместениот потпирач за глава?","sq":"Cili është roli i mbështetëses së kokës të rregulluar siç duhet?","en":"What does a correctly adjusted head restraint do?"},
 "e":{"mk":"Правилно наместениот потпирач за глава го штити вратот при удар одзади.","sq":"Mbështetësja e kokës e rregulluar siç duhet e mbron qafën në goditje nga pas.","en":"A correctly adjusted head restraint protects your neck in a rear-end collision."},
 "a":[{"ok":true,"mk":"Го штити вратот при удар одзади","sq":"Mbron qafën në goditje nga pas","en":"Protects the neck in a rear-end collision"},
      {"mk":"Служи само за удобност на долги патувања","sq":"Shërben vetëm për rehati në udhëtime të gjata","en":"It is only for comfort on long trips"},
      {"mk":"Ја подобрува видливоста наназад","sq":"Përmirëson dukshmërinë prapa","en":"It improves rear visibility"}]}$j$);

select pg_temp.q($j${"cat":"vehicle-safety","d":1,
 "q":{"mk":"Како треба да патуваат малите деца во автомобил?","sq":"Si duhet të udhëtojnë fëmijët e vegjël në automjet?","en":"How should young children travel in a car?"},
 "e":{"mk":"Малите деца патуваат во соодветно детско седиште прилагодено на нивната возраст, тежина и висина.","sq":"Fëmijët e vegjël udhëtojnë në ulëse të përshtatshme për fëmijë sipas moshës, peshës dhe gjatësisë.","en":"Young children travel in a suitable child restraint for their age, weight and height."},
 "a":[{"ok":true,"mk":"Во соодветно детско седиште","sq":"Në ulëse të përshtatshme për fëmijë","en":"In a suitable child restraint"},
      {"mk":"Во скутот на возрасен патник","sq":"Në prehrin e një pasagjeri të rritur","en":"On an adult passenger's lap"},
      {"mk":"Без појас, ако патувањето е кратко","sq":"Pa rrip, nëse udhëtimi është i shkurtër","en":"Without a belt if the trip is short"}]}$j$);

-- ---------------- Driver responsibilities ----------------
select pg_temp.q($j${"cat":"driver-responsibilities","d":2,"free":true,
 "q":{"mk":"Учествувате во сообраќајна незгода во која има повредени. Што правите прво?","sq":"Merrni pjesë në aksident trafiku me të lënduar. Çfarë bëni së pari?","en":"You are involved in a collision in which people are injured. What do you do first?"},
 "e":{"mk":"Запирате, го обезбедувате местото (сопирачки светла, триаголник), повикувате итни служби и укажувате прва помош колку што можете.","sq":"Ndaloni, siguroni vendin (dritat e emergjencës, trekëndëshi), thërrisni shërbimet emergjente dhe jepni ndihmën e parë sa mundeni.","en":"Stop, secure the scene (hazard lights, warning triangle), call the emergency services and give first aid as far as you can."},
 "a":[{"ok":true,"mk":"Запирам, го обезбедувам местото, повикувам итни служби и укажувам помош","sq":"Ndaloj, siguroj vendin, thërras shërbimet emergjente dhe jap ndihmë","en":"Stop, secure the scene, call emergency services and give aid"},
      {"mk":"Го преместувам возилото и заминувам ако штетата е мала","sq":"E zhvendos automjetin dhe largohem nëse dëmi është i vogël","en":"Move my car and leave if the damage is minor"},
      {"mk":"Чекам друг да повика помош","sq":"Pres që dikush tjetër të thërrasë ndihmë","en":"Wait for someone else to call for help"}]}$j$);

select pg_temp.q($j${"cat":"driver-responsibilities","d":1,
 "q":{"mk":"За време на возење чувствувате силен замор. Што е правилно?","sq":"Gjatë drejtimit ndjeni lodhje të fortë. Çfarë është e drejtë?","en":"You feel very tired while driving. What is correct?"},
 "e":{"mk":"Заморот го забавува реагирањето. Единствено безбедно решение е да запрете на безбедно место и да се одморите.","sq":"Lodhja ngadalëson reagimin. E vetmja zgjidhje e sigurt është të ndaloni në vend të sigurt dhe të pushoni.","en":"Fatigue slows your reactions. The only safe solution is to stop somewhere safe and rest."},
 "a":[{"ok":true,"mk":"Запирам на безбедно место и се одморам","sq":"Ndaloj në vend të sigurt dhe pushoj","en":"Stop somewhere safe and rest"},
      {"mk":"Ја отворам шофершајбната и продолжувам","sq":"Hap dritaren dhe vazhdoj","en":"Open the window and keep going"},
      {"mk":"Забрзувам за побрзо да стигнам","sq":"Përshpejtoj që të mbërrij më shpejt","en":"Speed up to arrive sooner"}]}$j$);

select pg_temp.q($j${"cat":"driver-responsibilities","d":2,"multi":true,
 "q":{"mk":"Како алкохолот влијае врз возачот? (повеќе точни одговори)","sq":"Si ndikon alkooli te shoferi? (disa përgjigje të sakta)","en":"How does alcohol affect a driver? (more than one correct answer)"},
 "e":{"mk":"Алкохолот го забавува времето на реакција и ја влошува проценката на растојание и брзина. Тој не ја подобрува концентрацијата.","sq":"Alkooli ngadalëson kohën e reagimit dhe përkeqëson vlerësimin e distancës dhe shpejtësisë. Ai nuk e përmirëson përqendrimin.","en":"Alcohol slows reaction time and impairs judgement of distance and speed. It does not improve concentration."},
 "a":[{"ok":true,"mk":"Го забавува времето на реакција","sq":"Ngadalëson kohën e reagimit","en":"It slows reaction time"},
      {"ok":true,"mk":"Ја влошува проценката на растојание и брзина","sq":"Përkeqëson vlerësimin e distancës dhe shpejtësisë","en":"It impairs judgement of distance and speed"},
      {"mk":"Ја подобрува концентрацијата","sq":"Përmirëson përqendrimin","en":"It improves concentration"}]}$j$);

-- ---------------- First aid ----------------
select pg_temp.q($j${"cat":"first-aid","d":1,"free":true,
 "q":{"mk":"Кој е единствениот европски број за итни случаи?","sq":"Cili është numri unik evropian për emergjenca?","en":"What is the single European emergency number?"},
 "e":{"mk":"112 е единствениот европски број за итни случаи. Проверете ги и националните броеви за полиција, пожарникари и брза помош.","sq":"112 është numri unik evropian për emergjenca. Kontrolloni edhe numrat kombëtarë për policinë, zjarrfikësit dhe ndihmën e shpejtë.","en":"112 is the single European emergency number. Also learn the national numbers for police, fire and ambulance."},
 "a":[{"ok":true,"mk":"112","sq":"112","en":"112"},
      {"mk":"911","sq":"911","en":"911"},
      {"mk":"999","sq":"999","en":"999"}]}$j$);

select pg_temp.q($j${"cat":"first-aid","d":2,
 "q":{"mk":"Повредениот е во бессознание, но дише нормално. Во каква положба го ставате?","sq":"I lënduari është pa ndjenja, por merr frymë normalisht. Në cilin pozicion e vendosni?","en":"A casualty is unconscious but breathing normally. Which position do you place them in?"},
 "e":{"mk":"Бочната (стабилна) положба ги одржува дишните патишта слободни и спречува гушење. Постојано следете го дишењето до доаѓањето на итната помош.","sq":"Pozicioni anësor (i qëndrueshëm) i mban rrugët e frymëmarrjes të lira dhe parandalon mbytjen. Ndiqni frymëmarrjen deri në ardhjen e ndihmës.","en":"The recovery position keeps the airway open and prevents choking. Keep checking breathing until help arrives."},
 "a":[{"ok":true,"mk":"Бочна (стабилна) положба","sq":"Pozicion anësor (i qëndrueshëm)","en":"The recovery position"},
      {"mk":"Седечка положба","sq":"Pozicion ulur","en":"Sitting upright"},
      {"mk":"На стомак со главата надолу","sq":"Me bark me kokën poshtë","en":"Face down with the head lowered"}]}$j$);

select pg_temp.q($j${"cat":"first-aid","d":2,
 "q":{"mk":"Како постапувате при силно крварење од рана?","sq":"Si veproni në rast gjakderdhjeje të fortë nga një plagë?","en":"How do you deal with heavy bleeding from a wound?"},
 "e":{"mk":"Директен притисок врз раната, по можност со чиста газа или ткаенина, е првиот и најважен чекор за запирање на крварењето.","sq":"Shtypja e drejtpërdrejtë mbi plagë, mundësisht me garzë ose pëlhurë të pastër, është hapi i parë dhe më i rëndësishëm për ndalimin e gjakderdhjes.","en":"Direct pressure on the wound, ideally with a clean dressing or cloth, is the first and most important step to stop bleeding."},
 "a":[{"ok":true,"mk":"Притискам директно врз раната","sq":"Shtyp drejtpërdrejt mbi plagë","en":"Apply direct pressure to the wound"},
      {"mk":"Ја мијам раната со вода и чекам","sq":"E laj plagën me ujë dhe pres","en":"Rinse the wound with water and wait"},
      {"mk":"Му давам на повредениот да пие вода","sq":"I jap të lënduarit ujë për të pirë","en":"Give the casualty water to drink"}]}$j$);

select pg_temp.q($j${"cat":"first-aid","d":3,
 "q":{"mk":"Повреден мотоциклист лежи на патот со кацига. Што е правилно?","sq":"Një motoçiklist i lënduar shtrihet në rrugë me helmetë. Çfarë është e drejtë?","en":"An injured motorcyclist is lying on the road wearing a helmet. What is correct?"},
 "e":{"mk":"Кацигата не се вади, освен ако е неопходно за да се ослободат дишните патишта или да се изврши реанимација, бидејќи постои ризик од повреда на 'рбетот.","sq":"Helmeta nuk hiqet, përveç nëse është e domosdoshme për të liruar rrugët e frymëmarrjes ose për reanimim, sepse ka rrezik dëmtimi të shtyllës kurrizore.","en":"Do not remove the helmet unless it is essential to clear the airway or perform resuscitation, because of the risk of spinal injury."},
 "a":[{"ok":true,"mk":"Кацигата не ја вадам, освен ако е неопходно за дишењето","sq":"Nuk e heq helmetën, përveç nëse është e domosdoshme për frymëmarrjen","en":"Leave the helmet on unless it is essential for breathing"},
      {"mk":"Веднаш ја вадам кацигата","sq":"E heq helmetën menjëherë","en":"Remove the helmet immediately"},
      {"mk":"Го исправам повредениот во седечка положба","sq":"E ngre të lënduarin në pozicion ulur","en":"Sit the casualty upright"}]}$j$);

-- ---------------- Development exam configuration (NOT official) ----------------
insert into public.exam_configs (name, description, question_count, time_limit_minutes, pass_percent, distribution, is_active, is_official_verified, source_reference)
values ('Development practice exam — NOT official',
        'Development configuration for testing the simulator. Replace with the verified official exam structure before launch.',
        20, 30, 80, '[]'::jsonb, true, false, null);

-- ---------------- Intersection scenarios ----------------
create or replace function pg_temp.scen(p jsonb) returns void language plpgsql as $$
declare sid uuid; loc text;
begin
  insert into public.intersection_scenarios (slug, scene, correct_order, difficulty, sort_order, status, review_status, source_reference, is_free, is_dev_seed)
  values (p ->> 'slug', p -> 'scene', p -> 'order', (p ->> 'd')::int, (p ->> 'sort')::int, 'published', 'approved',
          'DEV SEED — verify against the road traffic law (ЗБСП) before production', coalesce((p ->> 'free')::boolean, false), true)
  returning id into sid;
  foreach loc in array array['mk','sq','en'] loop
    insert into public.intersection_translations (scenario_id, locale, title, prompt, explanation, rule_reference)
    values (sid, loc, p -> 'title' ->> loc, p -> 'prompt' ->> loc, p -> 'expl' ->> loc, p -> 'rule' ->> loc);
  end loop;
end $$;

select pg_temp.scen($j${"slug":"right-hand-rule","d":1,"sort":10,"free":true,
 "scene":{"layout":"cross","approaches":{},"vehicles":[{"id":"A","type":"car","from":"S","to":"N","color":"blue"},{"id":"B","type":"car","from":"W","to":"E","color":"red"}]},
 "order":[["A"],["B"]],
 "title":{"mk":"Правило на десна страна","sq":"Rregulli i së djathtës","en":"The right-hand rule"},
 "prompt":{"mk":"Крстосница без знаци и семафори. Подредете ги возилата по редоследот на минување.","sq":"Kryqëzim pa shenja dhe semaforë. Renditni automjetet sipas radhës së kalimit.","en":"Junction with no signs or lights. Put the vehicles in the order they pass."},
 "expl":{"mk":"Возилото B има возило од својата десна страна (A), па мора да го пропушти. A поминува прво, потоа B.","sq":"Automjeti B ka automjet në të djathtën e tij (A), prandaj duhet t'i lërë përparësinë. A kalon i pari, pastaj B.","en":"Vehicle B has vehicle A on its right, so B must give way. A goes first, then B."},
 "rule":{"mk":"Општо правило: на крстосница без регулација се пропушта возилото од десна страна.","sq":"Rregull i përgjithshëm: në kryqëzim pa rregullim i lihet përparësia automjetit nga e djathta.","en":"General rule: at an unregulated junction, give way to the vehicle on your right."}}$j$);

select pg_temp.scen($j${"slug":"left-turn-oncoming","d":1,"sort":20,"free":true,
 "scene":{"layout":"cross","approaches":{},"vehicles":[{"id":"A","type":"car","from":"S","to":"W","color":"blue"},{"id":"B","type":"car","from":"N","to":"S","color":"amber"}]},
 "order":[["B"],["A"]],
 "title":{"mk":"Скршнување лево","sq":"Kthimi majtas","en":"Turning left"},
 "prompt":{"mk":"Возилото A скршнува лево, B продолжува право од спротивната насока. Кој поминува прв?","sq":"Automjeti A kthehet majtas, B vazhdon drejt nga drejtimi i kundërt. Kush kalon i pari?","en":"Vehicle A turns left, B goes straight from the opposite direction. Who goes first?"},
 "expl":{"mk":"Возачот што скршнува лево ги пропушта возилата од спротивната насока. B поминува прво, потоа A.","sq":"Shoferi që kthehet majtas u lë përparësinë automjeteve nga drejtimi i kundërt. B kalon i pari, pastaj A.","en":"A driver turning left gives way to oncoming traffic. B goes first, then A."},
 "rule":{"mk":"Скршнување лево: се пропуштаат возилата од спротивната насока.","sq":"Kthimi majtas: u lihet përparësia automjeteve nga drejtimi i kundërt.","en":"Turning left: give way to oncoming vehicles."}}$j$);

select pg_temp.scen($j${"slug":"priority-road","d":2,"sort":30,
 "scene":{"layout":"cross","priority":["N","S"],"approaches":{"N":{"sign":"priority-road"},"S":{"sign":"priority-road"},"E":{"sign":"yield"},"W":{"sign":"yield"}},
          "vehicles":[{"id":"A","type":"car","from":"E","to":"W","color":"blue"},{"id":"B","type":"bus","from":"N","to":"S","color":"amber"}]},
 "order":[["B"],["A"]],
 "title":{"mk":"Пат со првенство","sq":"Rruga me përparësi","en":"Priority road"},
 "prompt":{"mk":"Патот север–југ е пат со првенство. Подредете ги возилата.","sq":"Rruga veri–jug është rrugë me përparësi. Renditni automjetet.","en":"The north–south road is the priority road. Put the vehicles in order."},
 "expl":{"mk":"Возилото A има знак за пропуштање и мора да го пропушти автобусот B кој се движи по патот со првенство, иако B доаѓа од левата страна на A.","sq":"Automjeti A ka shenjë lënieje përparësie dhe duhet ta lërë autobusin B që lëviz në rrugën me përparësi, edhe pse B vjen nga e majta e A.","en":"Vehicle A faces a give-way sign and must let bus B on the priority road go first, even though B comes from A's left."},
 "rule":{"mk":"Знаците имаат предност пред правилото на десна страна.","sq":"Shenjat kanë përparësi ndaj rregullit të së djathtës.","en":"Signs take precedence over the right-hand rule."}}$j$);

select pg_temp.scen($j${"slug":"three-vehicles","d":3,"sort":40,
 "scene":{"layout":"cross","approaches":{},"vehicles":[{"id":"A","type":"car","from":"S","to":"N","color":"blue"},{"id":"B","type":"car","from":"W","to":"E","color":"red"},{"id":"C","type":"car","from":"E","to":"W","color":"green"}]},
 "order":[["C"],["A"],["B"]],
 "title":{"mk":"Три возила","sq":"Tre automjete","en":"Three vehicles"},
 "prompt":{"mk":"Крстосница без знаци. Три возила продолжуваат право. Подредете ги.","sq":"Kryqëzim pa shenja. Tre automjete vazhdojnë drejt. Renditni ato.","en":"Unmarked junction. Three vehicles go straight on. Put them in order."},
 "expl":{"mk":"C нема возило од својата десна страна и поминува прво. Потоа A (на чија десна страна беше C), а на крај B, кое го има A од десна страна.","sq":"C nuk ka automjet në të djathtën e tij dhe kalon i pari. Pastaj A (që kishte C në të djathtë), e në fund B, që e ka A në të djathtë.","en":"C has no vehicle on its right, so it goes first. Then A (which had C on its right), and finally B, which has A on its right."},
 "rule":{"mk":"Правило на десна страна, применето по ред.","sq":"Rregulli i së djathtës, i zbatuar me radhë.","en":"The right-hand rule, applied in sequence."}}$j$);

select pg_temp.scen($j${"slug":"emergency-vehicle","d":2,"sort":50,
 "scene":{"layout":"cross","approaches":{},"vehicles":[{"id":"A","type":"ambulance","from":"W","to":"E","color":"white","siren":true},{"id":"B","type":"car","from":"S","to":"N","color":"blue"}]},
 "order":[["A"],["B"]],
 "title":{"mk":"Возило со првенство","sq":"Automjet me përparësi","en":"Emergency vehicle"},
 "prompt":{"mk":"Возилото на итна помош има вклучени сини светла и сирена. Кој поминува прв?","sq":"Ndihma e shpejtë ka drita blu dhe sirenë të ndezura. Kush kalon i pari?","en":"The ambulance has blue lights and siren on. Who goes first?"},
 "expl":{"mk":"Иако според правилото на десна страна B би имало првенство, возилото со вклучени посебни сигнали има првенство пред сите. A поминува прво.","sq":"Edhe pse sipas rregullit të së djathtës B do të kishte përparësi, automjeti me sinjale të veçanta të ndezura ka përparësi ndaj të gjithëve. A kalon i pari.","en":"Although B would have priority under the right-hand rule, a vehicle using its special signals has priority over everyone. A goes first."},
 "rule":{"mk":"Возилата со првенство имаат предност пред општите правила.","sq":"Automjetet me përparësi kanë përparësi ndaj rregullave të përgjithshme.","en":"Emergency vehicles using their signals take precedence over general rules."}}$j$);

select pg_temp.scen($j${"slug":"simultaneous-right-turns","d":2,"sort":60,
 "scene":{"layout":"cross","approaches":{},"vehicles":[{"id":"A","type":"car","from":"S","to":"E","color":"blue"},{"id":"B","type":"car","from":"N","to":"W","color":"red"}]},
 "order":[["A","B"]],
 "title":{"mk":"Истовремено минување","sq":"Kalim i njëkohshëm","en":"Passing at the same time"},
 "prompt":{"mk":"Двете возила скршнуваат десно. Подредете ги (ако можат истовремено, редоследот не е важен).","sq":"Të dy automjetet kthehen djathtas. Renditni ato (nëse mund të kalojnë njëkohësisht, radha nuk ka rëndësi).","en":"Both vehicles turn right. Put them in order (if they can go together, the order does not matter)."},
 "expl":{"mk":"Патеките на двете возила не се вкрстуваат, па можат да поминат истовремено.","sq":"Trajektoret e dy automjeteve nuk kryqëzohen, prandaj mund të kalojnë njëkohësisht.","en":"The two paths do not cross, so both vehicles may go at the same time."},
 "rule":{"mk":"Возила чии патеки не се вкрстуваат не се меѓусебно попречуваат.","sq":"Automjetet trajektoret e të cilëve nuk kryqëzohen nuk pengojnë njëri-tjetrin.","en":"Vehicles whose paths do not cross do not need to give way to each other."}}$j$);

-- Development bank transfer details (fictional — replace in the admin panel).
update public.app_settings set value = '{"recipient":"DEV — Polozi DOOEL (fictional)","bank":"DEV Bank","iban":"MK07 0000 0000 0000 000 (dev)","purpose_prefix":"POLOZI"}'::jsonb
 where key = 'bank_transfer';
