# Bizim Blok studio

Animated Azerbaijani comedy serial for TikTok / Instagram Reels / Story `@bizimblok`. One JSON file per episode in `blok/ep/<YYYYMMDD>.json`. All work is on branch **bizim-blok-voice** (never main).

```
python3 blok/studio/make.py check  blok/ep/X.json     # banned words, structure, credit estimate
python3 blok/studio/make.py job    blok/ep/X.json     # writes blok/job.json; commit+push -> GitHub Actions makes the voices (~3 min)
python3 blok/studio/make.py build  blok/ep/X.json     # after pulling blok/out: timeline + sound
python3 blok/studio/make.py stills blok/ep/X.json     # /tmp/blok_<id>/grid.png, one picture per beat: LOOK AT IT
python3 blok/studio/make.py render blok/ep/X.json     # full.mp4, story.mp4, cover.png in /tmp/blok_<id>/ (prints thumbnailOffset)
```
Needs: ffmpeg, numpy, scipy, playwright+chromium, fonts Montserrat and Noto Color Emoji. Voices are cached by voice+text, so changing pictures costs nothing. `blok/out/heard_*.json` = what a speech recogniser heard (it misreads Azerbaijani often: only a totally different sentence is a problem).

## Pronunciation
`pronounce.json` holds spellings that make the voice say a word correctly (`ver` -> `vér`, `noxud` -> with a Cyrillic х); the screen keeps the normal spelling. After the voices arrive run `make.py pron <ep>` (pip: praat-parselmouth): it measures whether an x contains "s" ("ks") and whether "ver" became "vər". For a suspicious word also read `heard_*.json`; add or adjust a rule (x -> Cyrillic х usually cures "ks", e -> é cures an open "ə"), then `job` again: only changed lines are remade. Prefer words with a simple sound; avoid rare words with x, ğ, q next to each other.

**Accent.** N, B, R, F and J have voices whose first language is not Azerbaijani; with loanwords in short lines (tort, kart, salat, kartof) they slip into Russian/English and the owner hears it at once ("Tort da var, dad!" was rejected). Give them longer sentences with Azerbaijani words and verbs (qutab, dolma, süfrə, bişirmişəm, gətirmişəm); leave loanwords to H, E, A, K, M, V, D. A few minutes after the voices the workflow also writes `blok/out/accent_<name>.json`; wait for it (max 10 min), then `make.py accent <ep>`. Any line it calls foreign: rewrite and make again (at most 2 rounds).

## Characters
H Həsən dayı (writes everyone's debts in his ledger, stingy, secretly kind) · N Gülsüm nənə (feeds everyone, plov, never accepts "doydum") · B Qurban baba (her husband, always live-streaming, glasses on his forehead) · A Aysel (Elvin's wife, student + young bride) · E Elvin (N+B's grandson, "businessman", always borrowing, brings "əhval-ruhiyyə" instead of gifts) · R Rauf (kind neighbour, everything happens to him) · K Nihad (Rauf's nephew, school leaver, moves in on 28 Jan) · M Kamil müəllim (Rauf's boss, loves meetings, never quite evil) · V Sevda (Rauf's colleague, knows everything about everyone) · extras U usta, S satıcı, C kuryer, T müəllim, O qonşu · D narrator (end question only).
Children (APPROVED by the owner, Həsən dayı's grandchildren, shown from the 25 Dec intro on; they move in on 2 Jan): F Fidan (about 5, very sweet, but every plan is hers) · J Tunar (about 6, cheeky, always the one who gets caught; "Pişik edib!"). They call Həsən dayı "Baba" (so call Qurban baba by name when both are present) and draw pictures in his ledger; he melts at once. Use them in about two episodes a week. They stand ~550 tall, so x 230/860, y ~1560, camera `z` 1.2-1.4 on them. Only safe everyday scenes; never alone in danger, never mocked, never scolded harshly. The word "vaza" is mispronounced ("vazza"): do not use it, say "güldan".
Running gags: 1 stəkan duz (2019) never returned; Rauf always pays; the orange cat; "Canlıya çıxıram!"; "Sonra verərəm".

## Episode format
`id, title, hook` (short banner over the first 2 s), `caption` (one funny line + question + 👇 + the hashtags from the plan), `scenes[]`, `end`, `cover`. Copy the closest existing episode and change it.
Scene: `bg` stair | kitchen | living | street | snow | yard | hall (wedding) | lift | market | bazaar | office | classroom(board,board2) | bedroom | beach | facade | plain(color); `music` toy (loud, festive) | play | calm | sneak | none; `story:true` = goes into the 16-34 s Story; `night:.3`; `badge` text; `cast` and `props` at the start; `beats[]`.
Beat: `who`,`say` (exact on-screen text, numbers as words), `tone` ("[whispering]", "[shouting]", "[sad]"… English tag for the voice), `tts` (only if it must be pronounced differently), `off:true` (voice on the phone); or no speech and `wait` seconds. Also `gap` (negative = interrupts), `delay`, `wait` (pause after), `quiet:true` (music stops: use before a punchline).
 `set`: {id:{x,y,arm 0-1,mood ok|angry|sly|shock|tired|sleep,look L|R,jump:1,rot,z,fromX (enters from off screen: -250 or 1300),hold:"🍉" or a prop name,hat party|chef|santa,santa:1, H: book mic phone, N: plate, B: phone, A: tray book, E: cool:false, R: env bread}} or null = leaves. `move` = seconds of movement.
 `props`: {name:{t,x,y,s,front:true,fall:1,wob}}; t: plov bowl table(w,cloth) yolka(lights) fikus door(open,n,c) fridge(full) sofa chair tv(e) sign(text "A|B",fs,c) envelope cart(n) samovar car cat(santa,run,f) lamp clock box gift desk(papers,pc:0,sc,e) printer(out) mug(c) screen(text "A|B"), or `e:"🍉"` for any emoji.
 `card` = full-screen insert: clock{text} list{title,rows[[a,b]],mark,step,scroll,count[a,b]} calc{steps[[label,value]]} live{e|scene:"ceiling",views[a,b],bg} chat{title,rows[[name,text,mine]]} text{text:"A|B",e}.
 `fx`: shake burst zoom confetti fireworks; `stamp` big word (or two), `nocap:true` with it; `emote` {id:"😅"}; `cam` {on,z} or {wide:1}; `sfx` boom slam whoosh pop ding tick ring doorbell knock meow rooster snore cheer sad drum cash horn crash boing write splash door beep gasp steps laugh.
Stage: 1080 wide, floor y≈1500-1560; two people at x≈280 and 800, three at 190/520/870. A table goes in front of people (`front:true`, y≈1690).
`end`: `ask` two short lines, `say` the question + "Şərhə yaz!", `cast` 2-3 ids, `pose`, `colors`. `cover`: `title` two short lines, `colors`, `cast`, `back`, `front`.

## Publishing files
`bash blok/studio/publish.sh /tmp/blok_<id>/<YYYYMMDD>.mp4 /tmp/blok_<id>/<YYYYMMDD>-story.mp4` (copy full.mp4 and story.mp4 to those names first) puts the videos on branch bizim-blok-video (one commit, force-pushed, newest 18 files) and prints the URLs for Buffer upload_asset. Never commit videos to bizim-blok-voice: the repository is already over 2 GB. Raw links are cached for 5 minutes: a corrected file needs a new name.
A scene beat may carry `title`: {t:"NAME",sub:"who it is",c:"#colour",y:330,d:1} = name plate for a new character (hidden while somebody speaks).

## Topical days (owner's order)
Every episode should fit the day it is posted. The plan already holds shortened working days, holidays, Halloween, Black Friday, 11.11, exams, school holidays, Formula weekend and football nights; keep those on their dates.
- Before writing, one web search: what do people in Azerbaijan live through on the target date (officially moved working day, first snow or heat, big match, school break)? If the plan row is "Sərbəst", its category is not "Əsas süjet" and something bigger is on that day, write about that instead (update C, D, E of the row). Never use news about politics, accidents, deaths, crime, illness or prices.
- Posting time must fit the topic (column I): work/office episodes, shortened days, 11.11 and Black Friday at 12:00 (Story 12:30) while people are still at work, because at 17:00-18:00 they leave; football 18:00 (Story 18:30), always before kick-off; everything else 21:00 (Story 21:30). If you change a row's topic to another kind, change column I too. Never use 09:00, 13:00, 19:00 or 20:30 (his other accounts).
- Shortened days 2027 (one hour less): 19 Mar, 27 May, 14 Jun, 25 Jun, 30 Dec. Never joke about the reason of the holiday. 19 Jan is shortened too, but because of the memorial day: do not mention it.
- Football (category "Futbol"): check with one search that the match is still on that date; if moved, use a neutral household topic and move the row. The video is made BEFORE the match: no score, no prediction, no winner. Say "millimiz", "bizim komanda", "böyük oyun", "final": no club, player, coach, broadcaster, opponent country or logo, no betting, no mocking of fans or a loss. The joke is the block watching it: remote control, tea, one ticket, light going out.

## Intrigue (owner's order: people must wait for the next episode every day)
- Plan column **L** = the last ~8 seconds of that day. After the episode's own twist comes a separate last scene (`"tag":1`, night, `music:"sneak"`, 3-4 beats, not `story`), then the end card asks about the mystery: `ask` ["Məktubu kim","yazıb?"], `say` "… Fikrini yaz, davamı sabah!", `cta` "Davamı sabah 21:00" (the real time of the next episode from column I; if tomorrow is a day without video, "Davamı <gün>"). Copy the tag scenes of 25-31 December.
- Every episode must still be complete and funny for someone who has never seen the page: the joke is finished before the tag, and the tag is understandable alone (one line says what the mystery is).
- If yesterday's tag left a question, touch it in one line within the first 10 seconds when it fits.
- Always answer: small questions within 2-5 days, the big one on the date in the plan. Never cheat, never end with "it was a dream". Give the viewer clues that can be guessed; read the comments through Buffer if possible and let a good theory be mentioned by a character.
- Mystery is warm and funny, never horror: no blood, ghosts, threats, crime, stalking.
- Where column L is empty (after 14 Feb) invent the tag from the running mystery in sheet "Qeydlər" rows 23-30 and write it into L, so the next day knows it. Also read L of the previous 3 days before writing.
- Mystery 1: door 17 (green `door` n:"17", c:"#3f6d4e", x 800) in a block of 16 flats. Behind it lives Həsən dayı's brother **Kərim** (id `G`, voice ready): black silhouette and name "???" until 31 Jan 2027; from that episode put `"reveal":1` at the top of the episode JSON and he appears in colour. Never say he is the brother before 25-26 Jan.
- Total length with tag: 58-70 s (this replaces 50-62 s). Caption: the mystery question may come first.

## What makes it good
**50-62 s in total (owner's order: about one minute, so the joke has time to be understood)**: 4-5 scenes, 15-20 spoken lines, 550-750 letters of speech. Use the extra time for a clear set-up (who wants what, why it matters), a reaction shot after each joke and 0.3-0.5 s of silence before punchlines; never for filler, repeats or slower speech. If an idea is only good for 40 s, add a second complication instead of stretching. The conflict is clear in the first 3 s. One idea, three or four escalating steps, a twist in the last scene, then a question people want to argue about. Lines under ~45 letters, spoken Azerbaijani as neighbours talk, each character stays in character. Something moves or changes on every beat; a pause (`quiet`) before the punchline. Every joke must make sense to someone who sees the page for the first time. Different backgrounds and props from the previous two days. Do not repeat a joke from the last 14 episodes.

## Hard rules (owner's order)
- No politics of any kind: government, officials, laws, prices/economy/currency as criticism, elections, war, army, police, borders, other countries or peoples, protests, historical disputes.
- No swearing, insults, humiliating words, body shaming, threats, violence, sexual content, alcohol, tobacco, gambling, drugs. "Qədəh" scenes use tea or compote.
- No jokes about religion, worship, fasting, prayer, funerals, illness, disability, ethnicity, regions or accents. On religious holidays only the family table, guests, sweets.
- No real people, brands, companies, apps, shops, channels, songs or universities by name.
- Office episodes (plan category "İş / ofis"): a made-up office with no named industry, company, product or logo; never telecom, mobile networks or call centres. Laugh at meetings, printers, lunch and deadlines, never at a recognisable person, a nationality, pay level, dismissal, harassment or an employer. The boss is funny and human, not humiliated.
- No medical, financial or legal advice. Children only in safe everyday situations.
- No comedy on memorial days: 20 Jan, 26 Feb, 31 Mar, 15 Jun, 27 Sep, 12 Dec (plan status "Video yoxdur"): post nothing. State holidays: a plain warm greeting or an ordinary household story, never a joke about the holiday.
- `make.py check` must pass; it only catches words, so also read every line yourself as a strict moderator. In doubt, choose a more innocent joke.

## Safe area and Stories (user feedback, 25 Dec 2026)
- TikTok enlarges the video on tall phones and cuts ~45-75 px from the left and right. `SK` in stage.js draws everything 8% smaller for this. Keep SK. Full-screen backgrounds and overlays must be drawn from x=-80 y=-120, 1240x2160, or black corners appear.
- After `stills`, look at the grid: no text, bubble, face or name tag may touch the left or right edge.
- A Story may only start and end at a scene boundary, never inside a word. make.py does this and adds 0.4 s of still picture and silence first, because Instagram swallows the first moment. Never cut a Story by hand from a finished video.
