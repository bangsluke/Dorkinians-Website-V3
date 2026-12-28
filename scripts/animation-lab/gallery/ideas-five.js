// Fifth gallery: Top 5, stat icons, club records, searching and filtering, empty pages and pop-ups. Numbered from 401.
// [id, name, what happens, when it plays, effort S/M/L, my pick, site section it is for]
const V='As it scrolls into view, once per visit.',C='As it scrolls into view, and again when you pick another stat.';
const T='Top 5, on team stats and club stats',R='Club records',K='Stat boxes on every page',F='Finding a player',G='Filters',E='Nothing to show',D='Switch to data table';
export const GROUPS=[
['top','Top 5','Today the rows slide in and the numbers roll. Each of these gives the leader a proper moment.',[
['t5-countdown','Countdown from five','Fifth to second slam in one at a time, then first place lands in gold with sparks and confetti.',C,'S',1,T],
['t5-spotlight','Spotlight finds first','A spotlight climbs the list in the dark, lighting each name, then the lights come up on first place and how far clear they are.',C,'S',0,T],
['t5-lineup','Five step forward','The five players rise up shoulder to shoulder under the floodlights, with the leader tallest in the middle.',C,'M',0,T],
['t5-pegs','Shirts on the pegs','A shirt drops onto a changing room peg for each player with their total on the back.',C,'M',0,T],
['t5-cards','Five cards turned','Five cards fan out face down, turn over one by one, and the gold one comes to the front.',C,'M',0,T],
['t5-stacks','Stacked in footballs','Footballs drop under each player until the tallest stack wins.',C,'M',0,T],
['t5-gap','Gap to the top','Everyone sets off together and stops at their own total, so you can see how far each is behind.',C,'S',0,T],
['t5-find','Glides to you','Opening the full list runs down to your own name and lights it up.','On tapping "Show all".','S',1,'The full list behind the Top 5']]],
['stats','Stat icons, records and comparison','Icons sit still on every page today, and records only move when one is broken.',[
['icon-act','Icons do their thing','The ball bounces, the boot kicks, the stopwatch spins and the card goes up, one after another.',V,'M',1,K],
['icon-lights','Icons switch on','Each dark icon flickers on in club yellow as its number arrives, and coloured ones light up in their own colours.',V,'S',0,K],
['rec-frames','Hung on the wall','Each record drops onto its nail in a gold frame, swings and settles.',V,'S',0,R],
['rec-chase','The chasing pack','The holder runs to the line and the closest challenger stops just behind, with how many they need.',V,'M',1,R],
['rec-carve','Carved in stone','The name is chiselled into the stone in sparks and the number is stamped beside it.',V,'S',0,R],
['cmp-push','Push for the line','The two players push against each other on every stat until the line settles.','When both players are picked.','S',1,'Full Comparison']]],
['find','Finding and filtering','The parts you tap most. All of these stay quick and never hold up a tap.',[
['pick-letters','Letters light up','Matching letters hop and turn yellow as you type, and names that no longer fit slide away.','As you type.','S',1,F],
['pick-reel','Names spin past','The list spins like a reel and stops on your player.','On choosing a player.','M',0,F],
['filter-count','Games count down','Every filter you tap counts down how many games are left, so you never end up with none.','As you tap filters.','M',1,G],
['filter-magnets','Magnets on the tactics board','The filters open as a tactics board and your choices snap on like magnets.','On opening and choosing filters.','M',0,G],
['drop-flaps','Menu flaps open','The options flap down like a scoreboard and the chart moves to your choice.','On opening any menu.','S',1,'Every drop-down menu']]],
['views','Changing the view','Small links and controls that change what is on the page.',[
['table-flip','Page turns over','The page turns over to show the table on the back.','On tapping the link.','S',0,D],
['table-pour','Boxes become rows','Each stat box stretches and slides into its row in the table.','On tapping the link.','M',1,D],
['dots-ball','Ball on the dots','The page dot is a football that rolls along as you swipe.','On swiping between pages.','S',1,'Page dots at the top'],
['tip-count','Pop-up counts','The tapped bar lights up, the rest dim and a small box pops up counting its numbers.','On tapping a bar.','S',0,'Pop-ups on every chart'],
['modal-grow','Grows from your tap','The pop-up grows out of the row you tapped and shrinks back into it when closed.','On opening and closing.','M',1,'Pop-ups that open from a row']]],
['rest','Quiet corners','Pages and small screens that have nothing today.',[
['empty-ball','Empty pitch','A ball rolls past a fluttering corner flag, with a button to clear your filters.','When there is nothing to show.','S',1,E],
['empty-bench','Empty bench','The dugout light flickers on and one spare shirt drops onto the bench.','When there is nothing to show.','S',0,E],
['answer-table','Passed down the list','A ball is passed from row to row and each answer appears as it arrives.','When an answer is a list.','S',0,'Answers that come as a list'],
['share-develop','Instant photo','Your stats card slides out like an instant photo, shakes and develops.','On tapping share.','S',1,'Sharing your stats'],
['status-mown','Freshly cut','A mower cuts the pitch stripe by stripe to show the stats are fresh.',V,'S',0,'Database Status'],
['crest-crow','The cockerel crows','Tap the badge and the cockerel jumps out, crows and goes back.','On tapping the badge at the top.','S',0,'Club badge at the top']]]
];
export const MIXES=[];
export const META={
from:401,out:'five.html',key:'dork-anim5',title:'Dorkinians animations, part five',
poster:{'t5-countdown':.66,'t5-spotlight':.36,'t5-lineup':.75,'t5-pegs':.93,'t5-cards':.5,'t5-stacks':.55,'t5-gap':.93,'t5-find':.9,'icon-act':.6,'icon-lights':.5,'rec-frames':.93,'rec-chase':.93,'rec-carve':.52,'cmp-push':.93,'pick-letters':.47,'pick-reel':.93,'filter-count':.62,'filter-magnets':.93,'drop-flaps':.47,'table-flip':.93,'table-pour':.93,'dots-ball':.23,'tip-count':.4,'modal-grow':.5,'empty-ball':.5,'empty-bench':.93,'answer-table':.93,'share-develop':.95,'status-mown':.5,'crest-crow':.5},
search:n=>`A fifth gallery of ${n} short looping phone videos for the Dorkinians FC stats site: eight ways to bring the Top 5 to life, moving stat icons, club records, player search, filters, menus, empty pages and pop-ups. Tap a clip to see it large. Mark each one yes, maybe or no, write notes, and copy the list. Dark green and yellow, club branded. Also: motion prototypes, leaderboard ideas, storyboard.`,
h1:()=>'Top 5 and the last still corners',
intro:n=>`${n} new clips: eight for the Top 5, then stat icons, club records, search, filters, menus, empty pages and pop-ups. Nothing here is a repeat of something you turned down. Tap a clip to see it large, then mark it yes, maybe or no.`,
small:'These are filmed prototypes. Players other than Luke are made up, portraits are drawn, and the numbers are samples. Clips start at 401.',
trio:['icon-act','t5-countdown','rec-chase'],nav:{top:'Top 5',stats:'Icons, records, comparison',find:'Find and filter',views:'Changing the view',rest:'Quiet corners'},
sh:{top:'the Top 5',stats:'icons, records and comparison',find:'finding and filtering',views:'changing the view',rest:'the quiet corners'},
ex:{top:['t5-countdown','t5-gap','so the gaps show once first place lands'],stats:['icon-act','icon-lights','so icons light up as they move'],find:['filter-count','filter-magnets','with the count on the tactics board'],views:['dots-ball','table-pour','but quicker'],rest:['empty-ball','empty-bench','one for games and one for players']},
moving:[
['Everywhere','Sections tip up, numbers roll, bars grow and the best one lights up, tables sort, and one stat gives a small follow-up now and then'],
['Home','Opening, questions, answers, black past chats and example questions, the gold Wrapped ticket'],
['Player','Every section. New today: the photo shrinks away as you scroll, the minutes watch repeats the stat that matters, and a tap anywhere closes the best opposition'],
['Team and club stats','Results, formations, goals, home and away, finishes, tenure, distributions, partnerships, team comparison and streak flames'],
['TOTW','The pitch, Star Man, changing week, the previous 10 weeks, player points and the monthly podium'],
['Club info','Club details, achievements, milestones, league tables, line-ups, captains, awards and links'],
['Wrapped','The ticket, the opening and all twelve slides'],
['Small screens','Stats menu, photo pop-up, feedback, sharing, badges and settings']]
};
