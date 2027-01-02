import base64
import json
import os
import subprocess
import urllib.request

REPO = '188968986-cmyk/188968986-cmyk.github.io'
BRANCH = 'main'
WEBHOOK_TOKEN = 'ec577e48-a764-4cec-96db-707fa304464f'
GAMES = ['memory', 'snake', 'breakout', '2048', 'flappy', 'tetris']
IGNORED_NAMES = {'TestBot', 'CorsCheck', 'VerificationBot', 'TestPlayer'}
API = 'https://api.github.com/repos/' + REPO + '/contents/pixel-play/data/%s'
HEADERS_BASE = {
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
}


def gh_token():
    token = os.environ.get('GITHUB_TOKEN')
    if token:
        return token
    out = subprocess.run(['gh', 'auth', 'token'], capture_output=True, text=True).stdout
    for line in out.splitlines():
        line = line.strip()
        if line.startswith('gho_') or line.startswith('github_pat_'):
            return line
    raise RuntimeError('no token found: set GITHUB_TOKEN or run gh auth login')


def api_get(url, token):
    headers = dict(HEADERS_BASE)
    headers['Authorization'] = 'Bearer ' + token
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp)


def api_put(url, token, message, content_b64, sha=None):
    headers = dict(HEADERS_BASE)
    headers['Authorization'] = 'Bearer ' + token
    body = {'message': message, 'content': content_b64, 'branch': BRANCH}
    if sha:
        body['sha'] = sha
    data = json.dumps(body).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers=headers, method='PUT')
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp)


def main():
    token = gh_token()
    url = 'https://webhook.site/token/%s/requests?per_page=100&sorting=latest' % WEBHOOK_TOKEN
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

    changed = False
    for game in GAMES:
        path = 'lb-%s.json' % game
        current = []
        sha = None
        try:
            remote = api_get(API % path, token)
            sha = remote.get('sha')
            raw = base64.b64decode(remote.get('content', '')).decode('utf-8')
            current = json.loads(raw).get('entries', [])
        except Exception:
            pass
        merged = current + scores[game]
        seen = set()
        unique = []
        for entry in merged:
            key = (entry.get('name'), entry.get('score'), str(entry.get('date')))
            if key in seen:
                continue
            seen.add(key)
            unique.append(entry)
        lower_is_better = game == 'memory'
        unique.sort(key=lambda e: e.get('score', 0), reverse=not lower_is_better)
        top = unique[:10]
        if top != current:
            content = json.dumps({'entries': top}, ensure_ascii=False)
            api_put(API % path, token, 'sync leaderboard: %s' % game,
                    base64.b64encode(content.encode('utf-8')).decode('ascii'), sha)
            print('updated', game, len(top))
            changed = True
    print('changed' if changed else 'unchanged')


if __name__ == '__main__':
    main()
