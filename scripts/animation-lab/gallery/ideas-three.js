// Third gallery: new styles for sections with no pick from the second, small moves for plain stats, and follow-ups. Numbered from 201.
// [id, name, what happens, when it plays, effort S/M/L, my pick, site section it is for]
const V='As it scrolls into view, once per visit.';
export const GROUPS=[
['small','Small moves for any stat','Light touches for stats that do not need a scene of their own. The first three play once as the stat scrolls into view. The follow-ups come back now and then while you read.',[
['simple-underline','Count and underline','Each number counts up and a short yellow line sweeps under it.',V,'S',1,'Any group of numbers'],
['simple-wave','Ripple','A small ripple runs down the rows, once.',V,'S',0,'Any list or table'],
['simple-best','Best one lights up','Your best bar turns yellow, catches the light and gets a small label.',V,'S',1,'Any chart or ranking'],
['echo-number','Follow-up: number glints','Every few seconds one number swells, glows yellow and its icon hops. A first version is already in the site.','Every 6 to 11 seconds, one at a time, while the page is still.','S',1,'Follow-ups on numbers'],
['echo-ball','Follow-up: ball rolls back','The ball at the end of a bar rolls back a little, then returns.','Now and then, one bar at a time.','S',0,'Follow-ups on bars'],
['echo-chart','Follow-up: chart breathes','A gentle wave runs along the bars, then the best one shines.','Now and then, while the chart is on screen.','S',0,'Follow-ups on charts']]],
['site','Getting around','The menu bar, filters, messages and long pages.',[
['nav-lift','Tab lifts out','The tab you pick rises out of the bar in a yellow disc and the last one sinks back.','Every tab change.','S',1,'Bottom navigation'],
['nav-draw','Icon draws itself','The icon you tap redraws itself, then gives a small pop.','Every tab change.','S',0,'Bottom navigation'],
['filters-chips','Filters stick to the page','The filters you choose fly out of the panel and stay as labels under your name, so you can see what is on.','On apply.','M',1,'Filters'],
['filters-resettle','Bars resettle','No reload and no blank: every bar springs from its old height to its new one.','On changing a filter.','S',0,'Filters'],
['toast-tick','Pill with a tick','A small pill drops in, opens out and draws its tick. Problems use calm grey.','On save, copy, sync or an error.','S',1,'Messages'],
['toast-banner','Banner unrolls','A club banner rolls down from the top, sways and rolls back up.','On save, share or sync.','S',0,'Messages'],
['top-ring','Ring and back to top','A ring fills as you scroll. Tap it to fly back to the top.','While scrolling long pages.','S',1,'Long pages'],
['section-tag','Where you are','A small label flips to the name of the section you are in.','While scrolling long pages.','S',0,'Long pages'],
['heading-kick','Heading kick','A ball rolls along under each heading, drawing the line behind it.',V,'S',0,'Section headings']]],
['home','Home and Wrapped','The question box and the start of Wrapped. The gold ticket stays as it is.',[
['ask-pass','One-two while it thinks','You and the club pass a ball back and forth until the answer arrives.','While an answer loads.','S',1,'Question box'],
['ask-fly','Suggestion flies in','Tap a suggested question and it flies up into the box and asks itself.','On tapping a suggestion.','S',1,'Suggested questions'],
['ask-outline','Outline and settle','The yellow outline draws itself round the box and the suggestions settle in.','When Home opens.','S',0,'Question box'],
['opener-tear','The ticket opens it','The gold ticket tears in two and your season is behind it.','When Wrapped opens.','M',1,'Wrapped opening'],
['opener-tunnel','Down the tunnel','You run down the tunnel and out into the ground.','When Wrapped opens.','M',0,'Wrapped opening'],
['opener-wheel','Seasons spin past','The years spin by and lock on this one.','When Wrapped opens.','S',0,'Wrapped opening']]],
['player','Player stats','The panels that had no pick last time. Each has a livelier option and a simpler one.',[
['penalty-gauge','Conversion dial','A needle swings up to how many you score.',V,'S',1,'Penalty Stats'],
['penalty-tally','Penalty tally','Ticks and crosses fill in one by one, as on TV.',V,'S',0,'Penalty Stats'],
['best-week-peak','Flag on the summit','Your season draws itself as a mountain range and a flag is planted on the highest peak.',V,'S',1,'Highest scoring week'],
['best-week-pages','Calendar flips','Calendar pages flip over until they land on your best month.',V,'S',1,'Highest scoring month'],
['start-board','Fourth official','The substitution board goes up with your win rates: green for starting, red for the bench.',V,'S',1,'Starting impact'],
['start-split','Split bars','Two bars push out from the middle for each comparison.',V,'S',0,'Starting impact'],
['games-stamp','Result stamped','Each game is a ticket that gets its W, D or L stamped on.','Row by row, as they scroll into view.','S',1,'All Games'],
['games-edge','Colour pulls back','Each row starts full of its result colour, which shrinks to a strip at the edge.','Row by row, as they scroll into view.','S',0,'All Games'],
['fixture-expand','Games that open up','Tap a game and it opens to show goals, assists and the line-up.','On tapping a game.','M',0,'All Games'],
['table-sort','Rows change places','Tap a heading and the rows slide past each other into their new order.','On sorting.','S',1,'Data table'],
['table-cascade','Rows fold down','Rows fold down one after another as their numbers count up.',V,'S',0,'Data table']]],
['team','Team stats','One section had no pick.',[
['streak-keepy','Keepie-uppies','The ball is kept up once for every game in the run, and the count goes up with it.',V,'M',1,'Team Streaks'],
['streak-dots','Run lights up','A row of recent games, with the run lighting up one by one.',V,'S',0,'Team Streaks']]],
['totw','Team of the Week','The first look at the team, the star man and the past weeks.',[
['totw-stickers','Sticker album','Each player is a sticker slapped into their place on the pitch.','First look at the week.','M',1,'The pitch'],
['totw-chalk','Lines go down','The pitch markings draw themselves and the team walks up line by line.','First look at the week.','S',0,'The pitch'],
['star-cover','Programme cover','The star man lands as the cover of the match programme.',V,'M',1,'Star Man'],
['star-draw','Star draws itself','A star draws round their photo, then fills in.',V,'S',0,'Star Man'],
['weeks-reel','Flick through the weeks','The weeks flick past like cards and come back to the best one.',V,'S',1,'Previous 10 Weeks'],
['weeks-path','Join the dots','A line joins the ten weeks and the best one swells.',V,'S',0,'Previous 10 Weeks']]],
['club','Club captains and awards','The last part of Club Info with no pick.',[
['captain-toss','Coin toss','A coin is tossed for each team and lands as the captain.',V,'S',1,'Club Captains'],
['captain-pennants','Pennants','Match pennants drop from a line, one per team, and swing to rest.',V,'S',0,'Club Captains'],
['award-rosettes','Rosettes','A rosette is pinned on for each winner and its ribbons swing.',V,'S',0,'Club Awards'],
['award-engrave','Name engraved','Each winner is engraved on a silver plate, with sparks off the tool.',V,'S',1,'Club Awards']]],
['profile','Profile and settings','Your header, sharing and the last of Settings.',[
['header-shirt','Your shirt','The club shirt drops in, turns round and has your name and appearances printed on.',V,'M',1,'Profile header'],
['header-ring','Ring round your photo','A yellow ring draws round your photo.',V,'S',0,'Profile header'],
['share-plane','Paper plane','Your card folds into a paper plane and flies off.','On share.','M',1,'Share stats'],
['share-pop','Shine and tick','The card catches the light and the button turns into a tick.','On share.','S',0,'Share stats'],
['screens-peek','Little previews','A small preview of each screen pops up in its row.',V,'S',1,'Available Screens'],
['screens-slide','Icons draw in','Each icon draws itself and its arrow nudges.',V,'S',0,'Available Screens'],
['status-fresh','Fresh stats arrive','Stats roll from the database to your phone, then the tick lands.',V,'S',1,'Database Status']]]
];
export const MIXES=[];
export const META={
from:201,keep:{'heading-kick':'101','fixture-expand':'132'},out:'three.html',key:'dork-anim3',title:'Dorkinians animations, part three',
poster:{'opener-tear':.36,'opener-tunnel':.4,'filters-chips':.5,'toast-tick':.25,'toast-banner':.25,'nav-draw':.5,'ask-pass':.3,'ask-fly':.32,'share-plane':.4,'share-pop':.36,'streak-keepy':.6,'echo-number':.21,'echo-ball':.25,'echo-chart':.5,'simple-wave':.3,'table-sort':.42,'captain-toss':.35,'award-engrave':.4,'games-edge':.17,'games-stamp':.38,'totw-stickers':.45,'status-fresh':.42,'screens-slide':.2},
search:n=>`A third gallery of ${n} short looping phone videos showing new animation styles for the parts of the Dorkinians FC stats site that had no pick last time, small moves for plain stats, and follow-up touches that return now and then. Tap a clip to see it large. Mark each one yes, maybe or no, write notes, and copy the list. Dark green and yellow, club branded. Also: motion prototypes, storyboard.`,
h1:()=>'New moves for what is left',
intro:n=>`${n} clips, all new styles apart from your two maybes, 101 and 132. Everything you turned down before is gone. Most sections have a livelier option and a simple one. Tap a clip to see it large, then mark it yes, maybe or no.`,
small:'These are filmed prototypes. Players other than Luke are made up, portraits are drawn placeholders, and the numbers are samples. New clips start at 201.',
trio:['streak-keepy','opener-tear','totw-stickers'],nav:{small:'Small moves',site:'Getting around',home:'Home and Wrapped',player:'Player',team:'Team',totw:'TOTW',club:'Captains and awards',profile:'Profile and settings'},
sh:{small:'the small moves',site:'getting around',home:'Home and Wrapped',player:'Player stats',team:'Team stats',totw:'Team of the Week',club:'captains and awards',profile:'Profile and settings'},
ex:{small:['simple-underline','echo-number','so it glints again later'],site:['nav-lift','nav-draw','so the icon draws as it lifts'],home:['ask-fly','ask-pass','one after the other'],player:['best-week-peak','best-week-pages','for week and month'],team:['streak-keepy','streak-dots','with the ball above the row'],totw:['totw-stickers','star-cover','with the star man last'],club:['captain-toss','award-rosettes','but quicker'],profile:['header-shirt','header-ring','with a smaller shirt']},
moving:[
['Everywhere','Sections tip up as you scroll and wait until you reach them, then one stat gives a small follow-up now and then'],
['Home','Opening, choosing a player, gains since your last visit, answers, calendar answers, past chats, the gold Wrapped ticket'],
['Player','Key stats, Form, every chart, Positional Stats, Match Results, Game Details, Partnerships, Impact, Distance, Opposition map and chart, Defensive Record, Minutes per Stats, Fantasy Points, Cards, Streaks, Captaincies and awards, Recordings'],
['Team','Key stats, charts, results, Formations, Unique players, Best finish, Season by season, Top 5, Recordings'],
['Club stats','Key stats, charts, results, Game Details, Player Tenure, both distributions, Unique pairs, Top 5, Recordings'],
['TOTW','Changing week, player points, the Players of the Month podium and ranking'],
['Club info','Corner flag, Achievements, badge race, Records, Milestones, league tables, season replay, latest result, results, squads, captain and award histories, Useful Links'],
['Wrapped','All twelve slides and the ending'],
['Profile and settings','Headline Stats, badge rings, badge unlocks, installing the app']]
};
