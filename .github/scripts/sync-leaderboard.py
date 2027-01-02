import json
import os
import urllib.request

TOKEN = 'ec577e48-a764-4cec-96db-707fa304464f'
GAMES = ['memory', 'snake', 'breakout', '2048', 'flappy', 'tetris']
IGNORED_NAMES = {'TestBot', 'CorsCheck', 'VerificationBot'}
DATA_DIR = 'pixel-play/data'

url = 'https://webhook.site/token/%s/requests?per_page=100&sorting=latest' % TOKEN
with urllib.request.urlopen(url, timeout=30) as resp:
    payload = json.load(resp)

scores = {g: [] for g in GAMES}
for req in payload.get('data', []):
    try:
        entry = json.loads(req.get('content') or '')
    except ValueError:
        continue
    if (entry.get('type') == 'score'
            and entry.get('game') in GAMES
            and entry.get('name')
            and entry.get('name') not in IGNORED_NAMES):
        scores[entry['game']].append(entry)

os.makedirs(DATA_DIR, exist_ok=True)
changed = False
for game in GAMES:
    path = os.path.join(DATA_DIR, 'lb-%s.json' % game)
    try:
        with open(path, encoding='utf-8') as f:
            current = json.load(f).get('entries', [])
    except (OSError, ValueError):
        current = []
    lower_is_better = game == 'memory'
    merged = current + scores[game]
    seen = set()
    unique = []
    for entry in merged:
        key = (entry.get('name'), entry.get('score'), str(entry.get('date')))
        if key in seen:
            continue
        seen.add(key)
        unique.append(entry)
    unique.sort(key=lambda e: e.get('score', 0), reverse=not lower_is_better)
    top = unique[:10]
    if top != current:
        with open(path, 'w', encoding='utf-8') as f:
            json.dump({'entries': top}, f, ensure_ascii=False)
        changed = True
        print('updated', game, len(top))
print('changed' if changed else 'unchanged')
