#!/usr/bin/env python3
"""Draws the made-up venue used by The Pecking Order's "try it" button.
Writes hatch/consultancy/pecking-order/sample-floor-plan.pdf and sample-agenda.pdf.
The venue and the conference are invented. No real hotel is shown."""
import os
from reportlab.lib.pagesizes import letter, landscape
from reportlab.pdfgen import canvas

OUT = os.path.join(os.path.dirname(__file__), '..', 'hatch', 'consultancy', 'pecking-order')
S = 3.0            # points per foot
OX, OY = 51, 60    # where the building's corner sits on the page

def X(ft): return OX + ft * S
def Y(ft): return OY + ft * S

def wall(c, x1, y1, x2, y2, gaps=()):
    """A wall from (x1,y1) to (x2,y2) in feet, with door gaps given as (from, to) along it."""
    horiz = y1 == y2
    a, b = (x1, x2) if horiz else (y1, y2)
    cuts = sorted(gaps)
    pos = a
    for g0, g1 in cuts + [(b, b)]:
        if g0 > pos:
            if horiz: c.line(X(pos), Y(y1), X(g0), Y(y1))
            else: c.line(X(x1), Y(pos), X(x1), Y(g0))
        pos = max(pos, g1)

def door(c, hx, hy, dx, dy, ax, ay, w=4):
    """Door leaf and swing. Hinge at (hx,hy); the opening runs along (dx,dy); it swings toward (ax,ay)."""
    c.setLineWidth(0.7)
    c.line(X(hx), Y(hy), X(hx + ax * w), Y(hy + ay * w))
    steps = 10
    import math
    pts = []
    for i in range(steps + 1):
        t = (math.pi / 2) * i / steps
        px = hx + (dx * math.cos(t) + ax * math.sin(t)) * w
        py = hy + (dy * math.cos(t) + ay * math.sin(t)) * w
        pts.append((X(px), Y(py)))
    for p, q in zip(pts, pts[1:]): c.line(p[0], p[1], q[0], q[1])
    c.setLineWidth(2)

def label(c, x, y, name, dims=None, size=9):
    c.setFont('Helvetica-Bold', size)
    lines = name.split('\n')
    yy = Y(y) + (len(lines) - 1) * size * 0.6
    for ln in lines:
        c.drawCentredString(X(x), yy, ln); yy -= size * 1.15
    if dims:
        c.setFont('Helvetica', size - 2)
        c.drawCentredString(X(x), yy - 1, dims)

def plan():
    c = canvas.Canvas(os.path.join(OUT, 'sample-floor-plan.pdf'), pagesize=landscape(letter))
    c.setTitle('The Henhouse Grand: conference level (made-up sample)')
    c.setFont('Helvetica-Bold', 15); c.drawString(OX, 570, 'THE HENHOUSE GRAND')
    c.setFont('Helvetica', 10); c.drawString(OX, 556, 'Conference level floor plan. A made-up venue for trying The Pecking Order.')
    c.setLineWidth(2)
    # outer walls, entrance on the south side
    wall(c, 0, 0, 230, 0, gaps=[(113, 127)])
    wall(c, 0, 160, 230, 160)
    wall(c, 0, 0, 0, 160)
    wall(c, 230, 0, 230, 160)
    # ballroom
    wall(c, 0, 70, 120, 70, gaps=[(30, 34), (86, 90)])
    wall(c, 120, 70, 120, 160)
    # scratch hall and feather room
    wall(c, 120, 110, 180, 110, gaps=[(146, 150)])
    wall(c, 180, 110, 180, 160)
    wall(c, 180, 120, 230, 120, gaps=[(202, 206)])
    # south row: nests, boardroom, restrooms, kitchen
    wall(c, 0, 40, 90, 40, gaps=[(13, 17), (43, 47), (73, 77)])
    wall(c, 30, 0, 30, 40); wall(c, 60, 0, 60, 40); wall(c, 90, 0, 90, 40)
    wall(c, 90, 30, 110, 30)
    wall(c, 110, 0, 110, 30, gaps=[(12, 16)])
    wall(c, 130, 0, 130, 40)
    wall(c, 130, 40, 230, 40, gaps=[(148, 152), (196, 200)])
    wall(c, 170, 0, 170, 40)
    # doors
    door(c, 30, 70, 1, 0, 0, 1); door(c, 86, 70, 1, 0, 0, 1)
    door(c, 146, 110, 1, 0, 0, 1); door(c, 202, 120, 1, 0, 0, 1)
    door(c, 13, 40, 1, 0, 0, -1); door(c, 43, 40, 1, 0, 0, -1); door(c, 73, 40, 1, 0, 0, -1)
    door(c, 110, 12, 0, 1, -1, 0)
    door(c, 148, 40, 1, 0, 0, -1); door(c, 196, 40, 1, 0, 0, -1)
    # labels
    label(c, 60, 114, 'Grand Roost\nBallroom', "120' x 90'", 12)
    label(c, 150, 134, 'Scratch Hall', "60' x 50'")
    label(c, 205, 139, 'Feather Room', "50' x 40'")
    label(c, 15, 19, 'Nest A', "30' x 40'", 8)
    label(c, 45, 19, 'Nest B', "30' x 40'", 8)
    label(c, 75, 19, 'Nest C', "30' x 40'", 8)
    label(c, 100, 15, 'Perch\nBoardroom', "20' x 30'", 6)
    label(c, 175, 84, 'Prefunction Foyer', None, 10)
    label(c, 150, 19, 'Restrooms', None, 8)
    label(c, 200, 19, 'Kitchen', None, 8)
    c.setFont('Helvetica', 7); c.drawCentredString(X(120), Y(-7), 'MAIN ENTRANCE')
    c.showPage()

    # page 2: capacity chart
    c.setFont('Helvetica-Bold', 15); c.drawString(OX, 570, 'THE HENHOUSE GRAND')
    c.setFont('Helvetica', 10); c.drawString(OX, 556, 'Capacity chart. Made-up numbers for a made-up venue.')
    cols = [('Room', 51), ('Dimensions', 215), ('Sq Ft', 300), ('Ceiling', 360), ('Theater', 420),
            ('Classroom', 485), ('Banquet', 560), ('Reception', 625), ('Boardroom', 700)]
    rows = [
        ('Grand Roost Ballroom', "120' x 90'", '10,800', "18'", '1,080', '600', '720', '1,200', '-'),
        ('Scratch Hall', "60' x 50'", '3,000', "14'", '300', '165', '200', '330', '-'),
        ('Feather Room', "50' x 40'", '2,000', "12'", '200', '110', '130', '220', '60'),
        ('Nest A', "30' x 40'", '1,200', "10'", '120', '65', '80', '130', '36'),
        ('Nest B', "30' x 40'", '1,200', "10'", '120', '65', '80', '130', '36'),
        ('Nest C', "30' x 40'", '1,200', "10'", '120', '65', '80', '130', '36'),
        ('Perch Boardroom', "20' x 30'", '600', "10'", '-', '-', '-', '-', '18'),
    ]
    y = 520
    c.setFont('Helvetica-Bold', 9)
    for name, x in cols: c.drawString(x, y, name)
    c.setLineWidth(0.5); c.line(51, y - 5, 750, y - 5)
    c.setFont('Helvetica', 9)
    for r in rows:
        y -= 20
        for (name, x), v in zip(cols, r): c.drawString(x, y, v)
    c.save()

AGENDA = [
    ('h', 'POULTRY FUTURES SUMMIT 2027'),
    ('p', 'Draft agenda for venue planning. A made-up conference.'),
    ('p', 'Expected attendance: 400'),
    ('d', 'Day 1: Tuesday, March 9'),
    ('s', '7:30 AM - 8:30 AM', 'Registration and Coffee'),
    ('s', '8:30 AM - 10:00 AM', 'Opening Keynote: The Sky Is Not Falling (400)'),
    ('s', '10:00 AM - 10:15 AM', 'Coffee Break'),
    ('s', '10:15 AM - 11:15 AM', 'Breakout: Free Range Finance (150)'),
    ('s', '10:15 AM - 11:15 AM', 'Breakout: Coop Security After Dark (110)'),
    ('s', '10:15 AM - 11:15 AM', 'Breakout: Feed Supply Chains (90)'),
    ('s', '10:15 AM - 11:15 AM', 'Workshop: Hands-on Nest Design (40)'),
    ('s', '11:30 AM - 12:45 PM', 'Networking Lunch (380)'),
    ('s', '1:00 PM - 2:00 PM', 'Panel: Which Came First'),
    ('s', '1:00 PM - 2:00 PM', 'Breakout: Molting Season Staffing'),
    ('s', '1:00 PM - 2:00 PM', 'Workshop: Egg Grading Certification (60)'),
    ('s', '1:00 PM - 2:30 PM', 'Board of Directors Meeting (14)'),
    ('s', '2:15 PM - 3:15 PM', 'General Session: State of the Flock'),
    ('s', '5:30 PM - 7:00 PM', 'Welcome Reception (300)'),
    ('d', 'Day 2: Wednesday, March 10'),
    ('s', '8:00 AM - 9:00 AM', 'Breakfast (350)'),
    ('s', '9:15 AM - 10:15 AM', 'Breakout: Rooster Relations (130)'),
    ('s', '9:15 AM - 10:15 AM', 'Breakout: The Fox Problem (125)'),
    ('s', '9:15 AM - 10:15 AM', 'Breakout: Incubator Startups (125)'),
    ('s', '9:15 AM - 10:15 AM', 'Workshop: Advanced Scratching (30)'),
    ('s', '10:30 AM - 11:30 AM', 'Closing Keynote: Crossing the Road (400)'),
    ('s', '11:30 AM - 1:00 PM', 'Awards Luncheon (360)'),
]

def agenda():
    c = canvas.Canvas(os.path.join(OUT, 'sample-agenda.pdf'), pagesize=letter)
    c.setTitle('Poultry Futures Summit 2027: draft agenda (made-up sample)')
    y = 730
    for row in AGENDA:
        kind = row[0]
        if kind == 'h': c.setFont('Helvetica-Bold', 16); c.drawString(72, y, row[1]); y -= 20
        elif kind == 'p': c.setFont('Helvetica', 10); c.drawString(72, y, row[1]); y -= 15
        elif kind == 'd': y -= 12; c.setFont('Helvetica-Bold', 12); c.drawString(72, y, row[1]); y -= 20
        else:
            c.setFont('Helvetica', 10); c.drawString(72, y, row[1]); c.drawString(200, y, row[2]); y -= 16
    c.save()

if __name__ == '__main__':
    plan(); agenda(); print('wrote sample PDFs to', os.path.abspath(OUT))
