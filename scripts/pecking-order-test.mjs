// Checks for The Pecking Order's rules. No network, no browser, no model calls.
// Run: node scripts/pecking-order-test.mjs
import * as PO from '../hatch/consultancy/pecking-order/pecking-order.js';

let pass = 0, fail = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; if (!ok) console.log(`FAIL ${name}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`); };
const t = (h, m = 0) => h * 60 + m;

// --- times ---
eq('both meridiems', PO.resolveRange('8', '30', 'AM', '10', '00', 'AM'), [t(8, 30), t(10)]);
eq('end meridiem only, same half', PO.resolveRange('1', '00', null, '2', '30', 'PM'), [t(13), t(14, 30)]);
eq('end meridiem only, crosses noon', PO.resolveRange('11', '00', null, '12', '30', 'PM'), [t(11), t(12, 30)]);
eq('no meridiem, morning', PO.resolveRange('9', '15', null, '10', '15', null), [t(9, 15), t(10, 15)]);
eq('no meridiem, afternoon', PO.resolveRange('1', '00', null, '2', '00', null), [t(13), t(14)]);
eq('24 hour clock', PO.resolveRange('13', '30', null, '14', '15', null), [t(13, 30), t(14, 15)]);
eq('fmtTime', [PO.fmtTime(t(0, 5)), PO.fmtTime(t(12)), PO.fmtTime(t(17, 30))], ['12:05 AM', '12:00 PM', '5:30 PM']);

// --- session types ---
const type = s => PO.classify(s).id;
eq('lunch beats networking', type('Networking Lunch'), 'meal');
eq('reception beats opening', type('Opening Reception'), 'reception');
eq('breakout is not a break', type('Breakout: Coop Security'), 'breakout');
eq('coffee break', type('Coffee Break'), 'break');
eq('breakfast is a meal', type('Breakfast'), 'meal');
eq('workshop beats opening', type('Workshop: Opening Your Mind'), 'workshop');
eq('keynote', type('Closing Keynote'), 'general');
eq('board', type('Board of Directors Meeting'), 'board');
eq('unknown falls to breakout', type('Fox Awareness'), 'breakout');
// from the first real agenda (a medical society's Saturday program)
eq('"Transition" in a course title is not a break', type('C32 - The Handoff That Matters: Transition: Practical Pearls'), 'breakout');
eq('"Executive Time Management" is not a board meeting', type('The Gift of Time: Bringing Together Executive Time Management'), 'breakout');

// --- agenda ---
const ag = PO.parseAgenda([
  'POULTRY FUTURES SUMMIT 2027', 'Expected attendance: 400', 'Day 1: Tuesday, March 9',
  '8:30 AM - 10:00 AM  Opening Keynote (400)',
  '10:15 - 11:15  Concurrent Breakouts', '\u2022 Free Range Finance (150)', '\u2022 Feed Supply Chains',
  '11:30 AM \u2013 12:45 PM  Networking Lunch  380',
  '1:00 PM  Panel: Which Came First', '2:00 PM  Closing Remarks 2027',
  'Day 2', '9:00am-10:00am Workshop: Scratching, 30 ppl',
]);
eq('total attendance', ag.total, 400);
eq('session count (heading with bullets dropped)', ag.sessions.length, 7);
eq('titles', ag.sessions.map(s => s.title), ['Opening Keynote', 'Free Range Finance', 'Feed Supply Chains', 'Networking Lunch', 'Panel: Which Came First', 'Closing Remarks 2027', 'Workshop: Scratching']);
eq('stated counts', ag.sessions.map(s => s.stated), [400, 150, null, 380, null, null, 30]);
eq('bullets take the heading time', [ag.sessions[1].start, ag.sessions[1].end], [t(10, 15), t(11, 15)]);
eq('start-only runs to the next start', [ag.sessions[4].start, ag.sessions[4].end], [t(13), t(14)]);
eq('days', ag.sessions.map(s => s.dayIndex), [1, 1, 1, 1, 1, 1, 2]);
eq('title line is skipped, not a session', ag.skipped, ['POULTRY FUTURES SUMMIT 2027']);
eq('a year in brackets is not a headcount', PO.parseAgenda(['9:00 AM - 10:00 AM Outlook (2027)']).sessions[0].stated, null);
eq('"Breakout 1-3" is not a time', PO.parseAgenda(['Breakout 1-3 overview']).sessions.length, 0);

PO.estimateCounts(ag.sessions, ag.total);
eq('breakout with no count splits what is left', ag.sessions[2].count, 210);   // 90% of 400 = 360, less 150
eq('guess is marked', [ag.sessions[2].estimated, ag.sessions[1].estimated], [true, false]);
eq('general session gets everyone', ag.sessions[5].count, 400);

// --- capacity chart ---
const cell = (text, x) => ({ text, x0: x, x1: x + text.length * 5 });
const chart = PO.parseChart([
  { cells: [cell('THE HENHOUSE GRAND', 50)] },
  { cells: [cell('Room', 50), cell('Dimensions', 215), cell('Sq Ft', 300), cell('Ceiling', 360), cell('Theater', 420), cell('Classroom', 485), cell('Banquet', 560)] },
  { cells: [cell('Grand Roost Ballroom', 50), cell("120' x 90'", 215), cell('10,800', 300), cell("18'", 360), cell('1,080', 420), cell('600', 485), cell('720', 560)] },
  { cells: [cell('Perch Boardroom', 50), cell("20' x 30'", 215), cell('600', 300), cell("10'", 360), cell('-', 420), cell('-', 485), cell('-', 560)] },
]);
eq('chart rows', chart.map(r => r.name), ['Grand Roost Ballroom', 'Perch Boardroom']);
eq('chart numbers land in the right columns', [chart[0].sqft, chart[0].dims, chart[0].caps], [10800, [120, 90], { theater: 1080, classroom: 600, banquet: 720 }]);
eq('ceiling height is not a capacity', chart[1].caps, {});

// --- labels on the drawing ---
const ph = (text, x, y, h = 10) => ({ text, x0: x, x1: x + text.length * h * 0.5, y0: y, y1: y + h, h });
const labels = PO.readLabels([ph('Grand Roost', 100, 100, 14), ph('Ballroom', 108, 116, 14), ph("120' x 90'", 110, 134, 10), ph('Nest A 1,200 sq. ft.', 400, 300), ph('Kitchen', 600, 300),
  ph('Conference level floor plan. A made-up venue for trying The Pecking Order.', 50, 10)]);
eq('two-line name joined, size attached', labels.map(l => [l.name, l.sqft]), [['Grand Roost Ballroom', 10800], ['Nest A', 1200], ['Kitchen', null]]);
const merged = PO.mergeRooms(labels, [{ name: 'Grand Roost Ballroom', sqft: 9000, caps: { theater: 900 }, dims: [100, 90] }, { name: 'Loft', sqft: 500, caps: {} }]);
const smallChart = [{ name: 'Grand Roost Ballroom', sqft: 9000, caps: { theater: 900 }, dims: [100, 90] }, { name: 'Loft', sqft: 500, caps: {} }];
eq('chart wins and the disagreement is flagged', [merged.rooms[0].sqft, merged.flags.length, merged.flags[0].kind], [9000, 1, 'two-sizes']);
eq('kitchen is not bookable', merged.rooms.find(r => r.name === 'Kitchen').bookable, false);
eq('chart-only room is kept, off the map', PO.addChartOnly(merged.rooms, smallChart, new Set([merged.rooms[0].row])).find(r => r.name === 'Loft').offPlan, true);

// --- a convention center: numbered rooms, a two-page spread, run-together headings, drawn labels ---
const big = PO.parseChart([
  { y: 10, cells: [cell('Meeting Rooms 101-103', 30), cell('ROOM #', 576), cell('FT, LENGTH x WIDTH', 620), cell('M, LENGTH x WIDTH', 703), cell('SQ FT', 802), cell('SQ METERS', 833), cell('FT', 911), cell('M', 956), cell('THEATER* BANQUET** CLASSROOM***', 975)] },
  { y: 20, cells: [cell('HALL B', 36), cell('101', 576), cell("52'6\" x 38'2\"", 640), cell('16m x 11.6m', 720), cell('2000', 805), cell('185.8', 840), cell("12'6\"", 905), cell('3.8', 955), cell('206', 990), cell('120', 1040), cell('72', 1100)] },
  { y: 30, cells: [cell('194,000 square feet', 36), cell('146ABC', 576), cell("153'10\" x 82'2\"", 630), cell('46.9m x 25m', 720), cell('12500', 800), cell('1,161.3', 835), cell("17'", 905), cell('5.2', 955), cell('1458', 985), cell('670', 1040), cell('529', 1095)] },
  { y: 40, cells: [cell('146A', 576), cell("82'2\" x 50'11\"", 640), cell('4200', 805), cell('18', 908), cell('432', 990), cell('240', 1040), cell('189', 1095)] },
  { y: 50, cells: [cell('146B', 576), cell("82'2\" x 52'", 640), cell('4100', 805), cell('522', 990), cell('210', 1040), cell('193', 1095)] },
  { y: 60, cells: [cell('146C', 576), cell("82'2\" x 50'11\"", 640), cell('4200', 805), cell('432', 990), cell('240', 1040), cell('189', 1095)] },
]);
eq('numbered rooms are rows; text from the facing page is not', big.map(r => r.name), ['101', '146ABC', '146A', '146B', '146C']);
eq('run-together headings still give three columns, read off the end of the line', [big[0].sqft, big[0].dims, big[0].caps], [2000, [52, 38], { theater: 206, banquet: 120, classroom: 72 }]);
eq('a whole-number ceiling height is not a capacity', [big[2].sqft, big[2].caps.theater], [4200, 432]);
const known = new Set(big.map(r => PO.norm(r.name)));
eq('a look-alike misread is mended when only one room fits', [PO.fixName('1468', known), PO.fixName('I01', known), PO.fixName('999', known), PO.fixName('SALON', known)], ['146B', '101', '999', 'SALON']);
const numbered = PO.readLabels([ph('ROOM', 100, 100, 6), ph('146A', 101, 107, 6), ph('CONCOURSE', 300, 300, 6), ph('STARBUCKS', 500, 300, 6)]);
eq('"ROOM" over a number is one label', numbered.map(l => l.name), ['ROOM 146A', 'CONCOURSE', 'STARBUCKS']);
const strict = PO.mergeRooms(numbered, [...big, ...Array.from({ length: 5 }, (_, i) => ({ name: 'X' + i, caps: {} }))]);
eq('with a big chart, only chart rooms and lobbies are kept', strict.rooms.map(r => [r.name, r.bookable]), [['146A', true], ['Concourse', false]]);
{ // pieces opened into one room, and the clash between a whole and its parts
  const A = { name: '146A', placed: true, floor: 0, seed: 5, tiles: 100, box: [0, 0, 9, 9], mid: [5, 5], sqft: 4200, caps: { theater: 432 }, cols: ['theater'], bookable: true };
  const B = { ...A, name: '146B', seed: 15, box: [10, 0, 19, 9], mid: [15, 5], sqft: 4100, caps: { theater: 522 } }, C = { ...A, name: '146C', seed: 25, box: [20, 0, 29, 9], mid: [25, 5] };
  const all = PO.addChartOnly([A, B, C], big, new Set(big.filter(r => /^146[ABC]$/.test(r.name))));
  const whole = all.find(r => r.name === '146ABC');
  eq('146ABC is its three pieces opened up', [whole.placed, whole.parts.length, whole.tiles, whole.box], [true, 3, 300, [0, 0, 29, 9]]);
  eq('101 is in the chart but on no drawing', all.find(r => r.name === '101').offPlan, true);
  const S2 = (id, title, count) => ({ id, title, dayIndex: 1, day: '', start: 600, end: 660, count, type: 'breakout', setup: 'theater' });
  const got2 = PO.assign(all.filter(r => r.name !== '101'), [S2(1, 'Big', 1200), S2(2, 'Small', 100)]);
  eq('booking the whole room takes its pieces', got2.map(a => [a.room && a.room.name, a.flags.map(f => f.kind).join()]), [['146ABC', ''], [null, 'none']]);
  const got3 = PO.assign(all.filter(r => r.name !== '101'), [S2(1, 'Mid', 500), S2(2, 'Small', 100)]);
  eq('booking a piece blocks the whole but not the other pieces', got3.map(a => a.room.name), ['146B', '146A']);
}
eq('posters go on an exhibit floor', [PO.classify('P1 - Poster Session 01').setup, PO.capacity({ sqft: 151000, caps: {}, cols: [] }, 'exhibit').n], ['exhibit', 5033]);
eq('a setup the chart has no column for falls back to the rule', PO.capacity({ sqft: 2000, caps: { theater: 206 }, cols: ['theater', 'banquet', 'classroom'] }, 'reception'), { n: 222, from: 'rule' });

// --- the grid: two rooms off a corridor, one door drawn shut ---
//  a 40 x 30 building inside a 60 x 50 page, wall down the middle at x=30, corridor along the bottom
const gw = 60, gh = 50, wall = new Uint8Array(gw * gh);
const H = (x0, x1, y) => { for (let x = x0; x <= x1; x++) wall[y * gw + x] = 1; }, V = (x, y0, y1) => { for (let y = y0; y <= y1; y++) wall[y * gw + x] = 1; };
H(10, 50, 10); H(10, 50, 40); V(10, 10, 40); V(50, 10, 40); V(30, 10, 32); H(10, 50, 32);
wall[32 * gw + 20] = 0; wall[32 * gw + 21] = 0;                       // room A has an open door; room B's is shut
const rooms = [{ name: 'A', cx: 20, cy: 20, sqft: 2000, bookable: true }, { name: 'B', cx: 40, cy: 20, bookable: true }, { name: 'Title', cx: 3, cy: 3, bookable: true }];
const seg = PO.segment(wall, gw, gh, rooms, 1);
eq('rooms inside are placed, a label outside is not', rooms.map(r => r.placed), [true, true, false]);
eq('room tiles (A also owns its two doorway tiles)', [rooms[0].tiles, rooms[1].tiles], [19 * 21 + 2, 19 * 21]);
eq('page margin is outside, corridor is shared floor', [seg.zone[2 * gw + 2], seg.zone[36 * gw + 30]], [-1, 0]);
const sc = PO.applyScale(rooms);
eq('unsized room is measured at the same scale', [rooms[1].sqft, rooms[1].source], [1990, 'measured off the drawing']);
const doors = PO.openDoors(seg.zone, gw, gh, rooms);
eq('a doorway is cut for the shut room only', doors.cut, 1);
eq('both rooms can be walked to', [PO.route(seg.zone, gw, gh, doors.start, rooms[0].seed).length > 0, PO.route(seg.zone, gw, gh, doors.start, rooms[1].seed).length > 0], [true, true]);

// --- who gets which room ---
const R = (name, sqft, caps = {}) => ({ name, sqft, caps, bookable: true });
const bigR = R('Big', 10000, { theater: 1000, banquet: 700 }), mid = R('Mid', 2000), small = R('Small', 1200), brd = { ...R('Boardroom', 600, { boardroom: 18 }), cols: ['theater', 'classroom', 'boardroom'] };
const S = (id, title, start, end, count) => { const c = PO.classify(title); return { id, title, dayIndex: 1, day: 'Day 1', start, end, count, type: c.id, setup: c.setup }; };
const sessions = [S(1, 'Keynote', t(9), t(10), 400), S(2, 'Breakout A', t(10, 15), t(11, 15), 150), S(3, 'Breakout B', t(10, 15), t(11, 15), 110), S(4, 'Breakout C', t(10, 15), t(11, 15), 300),
  S(5, 'Lunch', t(11, 20), t(12, 30), 380), S(6, 'Board Meeting', t(10, 15), t(11, 15), 14), S(7, 'Workshop', t(10, 15), t(11, 15), 30), S(8, 'Coffee Break', t(10), t(10, 15), null)];
const as = PO.assign([bigR, mid, small, brd], sessions);
const got = id => { const a = as.find(a => a.session.id === id); return [a.room && a.room.name, a.cap && a.cap.n, a.flags.map(f => f.kind).join(',')]; };
eq('rule capacity is sq ft over 10 for theater', PO.capacity(mid, 'theater'), { n: 200, from: 'rule' });
eq('chart capacity wins', PO.capacity(bigR, 'banquet'), { n: 700, from: 'chart' });
eq('a blank in the chart means not offered', PO.capacity(brd, 'classroom').n, 0);
eq('keynote takes the smallest room that holds 400', got(1), ['Big', 1000, '']);
eq('biggest breakout picks first', got(4), ['Big', 1000, 'roomy']);
eq('150 fits Mid (200)', got(2), ['Mid', 200, '']);
eq('110 fits Small (120), tight', got(3), ['Small', 120, 'tight']);
eq('board meeting gets the boardroom', got(6), ['Boardroom', 18, '']);
eq('workshop has no room left', got(7), [null, null, 'none']);
eq('lunch after a breakout in the same room is a flip', got(5), ['Big', 700, 'flip']);
eq('a break gets no meeting room', as.find(a => a.session.id === 8).unroomed, true);
eq('too big for anything: largest room, short by the difference', (() => { const a = PO.assign([mid], [S(1, 'Keynote', t(9), t(10), 260)])[0]; return [a.room.name, a.flags[0].text]; })(), ['Mid', 'Short by 60 seats.']);
eq('csv has a header and a row per session', PO.toCSV(as).split('\n').length, 9);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
