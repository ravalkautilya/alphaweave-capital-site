"""Write the conversations into assistant.html: python prompt-cards/build_chats.py

chats.json holds what the app answered or what a demo walkthrough page said, word for word.
"show" picks the parts that appear in the chat; the tool line opens the recorded text.
The script stops if a shown part is not in the recording. See README.md.
"""
import html
import json
import re
from pathlib import Path

from build import plain

HERE = Path(__file__).resolve().parent
PAGE = HERE.parent / 'assistant.html'
START, END = '<!-- chats -->', '<!-- /chats -->'
esc = html.escape
CARD = dict(name='Name', market='Market', timeframe='Timeframe', indicator='Indicator', entry='Entry', exit='Exit',
            stop='Stop', target='Target', size='Size', costs='Costs', direction='Direction', timing='Timing')


def flat(text):
    return ' '.join(re.sub(r'(?<!\w)_|_(?!\w)', '', plain(text)).split())


def tables(answer):
    """Every table row in the answer, without the header separators."""
    rows = [[c.strip() for c in line.strip().strip('|').split('|')] for line in answer.splitlines() if line.startswith('|')]
    return [r for r in rows if not all(set(c) <= set('-: ') for c in r)]


def grid(rows, head=None, warn=False):
    top = '<thead><tr>' + ''.join(f'<th scope="col">{esc(c)}</th>' for c in head) + '</tr></thead>' if head else ''
    body = ''.join('<tr>' + f'<th scope="row">{esc(r[0])}</th>' + ''.join(f'<td>{esc(c)}</td>' for c in r[1:]) + '</tr>' for r in rows)
    return f'<table class="ch-table{" ch-warn" if warn else ""}">{top}<tbody>{body}</tbody></table>'


def block(b, turn, where):
    said = flat(turn['answer'])

    def need(text):
        if ' '.join(text.split()) not in said:
            raise SystemExit(f'{where}: not in the recorded answer: {text}')
        return esc(text)
    warn = ' ch-red' if b.get('warn') else ''
    if 'h' in b:
        return f'<p class="ch-lead{warn}">{need(b["h"])}</p>'
    if 'p' in b:
        return f'<p>{need(b["p"])}</p>'
    for tag in ('ol', 'ul'):
        items = b.get('li' if tag == 'ul' else 'ol')
        if items:
            return f'<{tag}>' + ''.join(f'<li>{need(i)}</li>' for i in items) + f'</{tag}>'
    if 'pairs' in b:
        return grid([[need(a) and a, need(v) and v] for a, v in b['pairs']], warn=b.get('warn'))
    if 'rows' in b:
        found = {}
        for row in tables(plain(turn['answer'])):
            found.setdefault(row[0], row)
        missing = [r for r in b['rows'] if r not in found]
        if missing:
            raise SystemExit(f'{where}: no table row {missing}')
        return grid([found[r] for r in b['rows']], warn=b.get('warn'))
    if 'table' in b:
        head, *rows = [[r[i] for i in b['table']] for r in tables(plain(turn['answer']))]
        return grid(rows, head)
    if 'card' in b:
        return grid([[CARD[k], turn['card'][k][0] or 'Not set', turn['card'][k][1] if turn['card'][k][0] else ''] for k in b['card']])
    if 'files' in b:
        return '<ul class="ch-files">' + ''.join(f'<li>{need(f)}</li>' for f in b['files']) + '</ul>'
    if 'image' in b:
        return (f'<img class="ch-doc" src="{esc(b["image"])}" alt="{esc(b["alt"])}" width="{b["width"]}" '
                f'height="{b["height"]}" loading="lazy" decoding="async"/>')
    raise SystemExit(f'{where}: unknown block {b}')


def recorded(turn):
    text = re.sub(r'(?<!\w)_|_(?!\w)', '', plain(turn['answer']))
    text = '\n'.join(' · '.join(c.strip() for c in line.strip('|').split('|')) if line.startswith('|') else line
                     for line in text.splitlines() if not re.fullmatch(r'[|\-: ]+', line) or not line)
    if 'card' in turn:
        text += '\n\n' + '\n'.join(f'{CARD[k]}: {v or "Not set"}' + (f' ({o})' if v else '') for k, (v, o) in turn['card'].items())
    return text.strip()


def tool_line(turn, replay):
    tools = turn.get('tools') or []
    if replay:
        label, rows = 'Opened the demo walkthrough: offline, on saved data', []
    elif turn.get('tool_label'):
        label, rows = turn['tool_label'], []
    elif tools:
        names = [t.replace('_', ' ') for t in tools]
        label, rows = 'Used AlphaWeave: ' + ', then '.join(names), [('Tool' if len(tools) == 1 else 'Tools', ', '.join(tools))]
    else:
        label, rows = 'Filled in the strategy card: fixed rules, no AI model', []
    if turn.get('given'):
        rows.append(('Given', turn['given']))
    rows = ''.join(f'<div><dt>{k}</dt><dd>{esc(v)}</dd></div>' for k, v in rows)
    title = 'What the walkthrough page says' if replay else 'Files made' if turn.get('tool_label') else 'Full answer'
    return (f'<details class="ch-tool"><summary>{esc(label)}</summary><div class="ch-in">'
            + (f'<dl>{rows}</dl>' if rows else '')
            + f'<p class="ch-cap">{title}</p><p class="ch-full">{esc(recorded(turn))}</p></div></details>')


def render(chat):
    out = []
    for n, turn in enumerate(chat['turns'], 1):
        where, replay = f'{chat["id"]} turn {n}', chat.get('replay')
        if 'question' in turn:
            out.append(f'<div class="ch-you"><p class="ch-who">You ask</p><p class="ch-say">{esc(turn["question"])}</p></div>')
        else:
            who = 'You open the walkthrough' if replay and n == 1 else 'You click'
            out.append(f'<div class="ch-you ch-act"><p class="ch-who">{who}</p><p class="ch-say">{esc(turn["action"])}</p></div>')
        body = ''.join(block(b, turn, where) for b in turn['show'])
        nxt = f'<p class="ch-next">Next, for you: <strong>{esc(turn["next"])}</strong></p>' if turn.get('next') else ''
        by = 'The walkthrough shows' if replay else 'AlphaWeave made' if turn.get('tool_label') else 'AlphaWeave answers'
        out.append(f'<div class="ch-aw">{tool_line(turn, replay)}<div class="ch-reply"><p class="ch-who">'
                   f'{by}</p>{body}{nxt}</div></div>')
    return (f'<article class="ch-chat" id="chat-{chat["id"]}" data-group="{esc(chat["group"])}" data-label="{esc(chat["label"])}">\n'
            f'<header class="ch-bar"><img src="assets/alphaweave-brand-mark.svg" alt="" width="36" height="36" loading="lazy"/>'
            f'<div><h3>{esc(chat["label"])}</h3><p>Demo walkthrough: {esc(chat["demo"])}</p></div></header>\n'
            f'<div class="ch-body">' + '\n'.join(out) + '</div>\n</article>')


def main():
    chats = json.loads((HERE / 'chats.json').read_text(encoding='utf-8'))['chats']
    page = PAGE.read_bytes().decode('utf-8')
    if page.count(START) != 1 or page.count(END) != 1:
        raise SystemExit(f'assistant.html: expected one {START} and one {END}')
    head, rest = page.split(START)
    page = head + START + '\n' + '\n'.join(map(render, chats)) + '\n' + END + rest.split(END)[1]
    PAGE.write_bytes(page.encode('utf-8'))
    print(f'assistant.html: {len(chats)} conversations')


if __name__ == '__main__':
    main()
