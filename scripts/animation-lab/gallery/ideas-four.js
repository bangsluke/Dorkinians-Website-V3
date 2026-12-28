// Fourth gallery: penalties, a picture for players without a photo, and graphics that still had no movement of their own. Numbered from 301.
// [id, name, what happens, when it plays, effort S/M/L, my pick, site section it is for]
const V='As it scrolls into view, once per visit.',P='Everywhere a player has no photo: stats, profile, comparison, lists, Star Man and pop-ups.';
const PN='Penalty Stats',PH='Missing photo';
export const GROUPS=[
['pens','Penalty Stats','Every option finishes on scored, missed, saved and conceded, then shows shootouts on their own and how they compare with normal games.',[
['pen-net','The net fills up','Your goals pile up in the net and your misses sail over the bar. Saved and conceded slide in underneath.',V,'M',1,PN],
['pen-board','Stadium scoreboard','Four numbers light up on a stadium scoreboard, then an arrow climbs from your normal rate to your shootout rate.',V,'S',0,PN],
['pen-dive','Keeper dives','A goal, a miss and a save are played out against a diving keeper, each leaving its number in the goal.',V,'M',0,PN],
['pen-race','Balls climb','Two balls roll up to your conversion rates, games against shootouts, and the gap is stamped underneath.',V,'S',0,PN],
['pen-tiles','Four little scenes','Each number gets its own small scene: into the net, over the bar, a save, and the referee pointing to the spot.',V,'M',0,PN],
['pen-glass','Straight at you','The kick comes right at the screen, cracks the glass and the four numbers burst out of it.',V,'M',0,PN]]],
['photo','Players without a photo','Pick one look. Each clip shows it large for three players and small in a list, as it needs to work at both sizes.',[
['ph-crest','Crest and initials','Big yellow initials over a ghosted club crest.',P,'S',1,PH],
['ph-shirt','Back of the shirt','The club shirt from behind, with initials where the number goes.',P,'S',0,PH],
['ph-figure','Floodlit figure','A player in silhouette under the floodlights, in the club shirt. No initials.',P,'S',0,PH],
['ph-sticker','Missing sticker','A blank from a sticker album, waiting for its photo.',P,'S',0,PH],
['ph-position','Spot on the pitch','A small pitch with their initials where they usually play.',P,'M',0,PH],
['ph-bird','Cockerel colours','The cockerel in one of four club colourways, chosen by name.',P,'S',0,PH],
['ph-kit','Their own kit','Stripes, hoops, halves or a sash with initials. The name picks the pattern, so teammates look different.',P,'S',0,PH]]],
['compare','Comparisons','The radar charts only grow outwards today and the stat list has no winner.',[
['radar-elastic','Pulled into shape','Each corner is pulled out in turn like elastic, one player and then the other.','When both players are picked and on changing category.','S',0,'Radar Comparison'],
['radar-corners','Win the corner','Both shapes land, then each corner goes to whoever leads it and the score ticks up.','When both players are picked and on changing category.','M',1,'Radar Comparison'],
['cmp-final','Full-time score','Every stat sends a point to its winner until there is a final score.',V,'M',1,'Full Comparison'],
['teams-drop','Teams spin in','Each team spins into the chart in turn as its label lights up.',V,'S',0,'Team Comparison'],
['teams-lanes','Down the wing','Teams run out along lanes for one stat, then change places for the next.',V,'M',1,'Team Comparison']]],
['weeks','Weeks, captains and streaks','New ideas for sections where nothing has been picked yet.',[
['weeks-bounce','Ball bounces through','A ball bounces from week to week leaving each score, then lands on the best one.',V,'S',1,'Previous 10 Weeks'],
['weeks-flap','Scores flap over','Every week flaps through numbers like an old scoreboard and the best one lights up.',V,'S',0,'Previous 10 Weeks'],
['captain-huddle','Captains huddle','The captains come together in a huddle, then break to their teams.',V,'S',1,'Club Captains'],
['captain-stitch','Armband stitched','A captain\'s C is stitched on for each team.',V,'S',0,'Club Captains'],
['streak-fuse','Flame runs along','A flame burns along the line, counting each game until the run ends.',V,'S',1,'Longest streaks, team and club'],
['streak-climb','Tallest flame','The runs burn side by side and the longest one is the tallest flame.',V,'S',0,'Longest streaks, team and club']]],
['rest','Achievements, matches and small screens','Pop-ups and panels that only fade in today.',[
['medals-drop','Medals drop','A medal swings down for each achievement and catches the light.',V,'S',1,'Achievements'],
['medals-stars','A star for each','A star spins in for every time you have earned it.',V,'S',0,'Achievements'],
['lineup-form','Line-up runs out','The team runs into formation, then balls drop on the scorers.','On opening a match.','M',0,'Match details'],
['lineup-sheet','Team sheet','Names write themselves on the team sheet and goals are stamped beside them.','On opening a match.','S',1,'Match details'],
['menu-draw','Icons draw in','Each section in the stats menu gets a small icon that draws itself.','On opening the stats menu.','S',1,'Stats menu'],
['photo-zoom','Photo steps forward','The photo springs up full size, a yellow frame draws round it and it drops back when closed.','On tapping a photo.','S',1,'Photo pop-up'],
['feedback-post','In the post','Your message folds into an envelope and drops into a club post box.','On sending feedback.','S',0,'Report a bug or request a feature'],
['status-clock','Clock spins round','The hands spin round to when the stats were last updated.',V,'S',0,'Database Status']]]
];
export const MIXES=[];
export const META={
from:301,out:'four.html',key:'dork-anim4',title:'Dorkinians animations, part four',
poster:{'pen-net':.9,'pen-board':.9,'pen-dive':.47,'pen-race':.92,'pen-tiles':.92,'pen-glass':.9,'radar-elastic':.5,'radar-corners':.95,'cmp-final':.95,'teams-drop':.95,'teams-lanes':.45,'weeks-bounce':.47,'weeks-flap':.9,'captain-huddle':.34,'captain-stitch':.4,'streak-fuse':.34,'streak-climb':.32,'lineup-form':.62,'lineup-sheet':.9,'menu-draw':.5,'photo-zoom':.5,'feedback-post':.44,'status-clock':.9,...Object.fromEntries(['crest','shirt','figure','sticker','position','bird','kit'].map(k=>['ph-'+k,.3]))},
search:n=>`A fourth gallery of ${n} short looping phone videos for the Dorkinians FC stats site: six penalty animations, seven designs for players without a photo, and ideas for charts and pop-ups that do not move yet. Tap a clip to see it large. Mark each one yes, maybe or no, write notes, and copy the list. Dark green and yellow, club branded. Also: motion prototypes, avatar placeholder options, storyboard.`,
h1:()=>'Penalties, faces and what is left',
intro:n=>`${n} new clips: six ways to show penalties, seven looks for players without a photo, and ideas for the graphics that still sit there. Nothing here is a repeat of something you turned down. Tap a clip to see it large, then mark it yes, maybe or no.`,
small:'These are filmed prototypes. Players other than Luke are made up, portraits are drawn, and the numbers are samples. Clips start at 301.',
trio:['pen-net','ph-crest','streak-climb'],nav:{pens:'Penalties',photo:'Missing photo',compare:'Comparisons',weeks:'Weeks, captains, streaks',rest:'Everything else'},
sh:{pens:'penalties',photo:'the missing photo',compare:'comparisons',weeks:'weeks, captains and streaks',rest:'everything else'},
ex:{pens:['pen-net','pen-race','with the net first and the climb after'],photo:['ph-crest','ph-kit','so the background changes by name'],compare:['radar-corners','cmp-final','with one score for both'],weeks:['weeks-bounce','weeks-flap','so the ball flips each score'],rest:['lineup-form','lineup-sheet','side by side on a laptop']},
moving:[
['Everywhere','Sections tip up, numbers count, bars grow and the best one lights up, tables sort, and one stat gives a small follow-up now and then'],
['Home','Opening, questions, answers, past chats, the gold Wrapped ticket'],
['Player','Key stats, seasons, results, streaks, partnerships and most other panels. New today: clean sheets on the shutter, the best week adding up, partnerships replaying, recordings and flames'],
['Team and club stats','Results, formations, goals, home and away, best finish, tenure, both distributions, partnerships, unique players, recordings and team streak flames'],
['TOTW','The pitch, Star Man, changing week, player points and the monthly podium'],
['Club info','Club details, achievements, records, milestones, league tables, results, squads, awards and links'],
['Wrapped','The ticket, the opening and all twelve slides'],
['Profile and settings','Photo ring, headline stats, badges, sharing and screen previews']]
};
