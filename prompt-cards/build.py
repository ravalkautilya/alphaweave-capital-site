"""Write the prompt-and-result cards into the pages: python prompt-cards/build.py

answers.json holds what the app answered, word for word. cards.json says which page and
slot each question goes in, with a short headline and reason. Sizes, limits and amounts
are read from the saved answer. See README.md for how to add a question.
"""
import html
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
# Facts about the sample portfolio that a reason may mention although the answer does not.
SAMPLE_FACTS = {'10', '60,000', '90,000', '25'}
NUMBER = re.compile(r'\d[\d,]*(?:\.\d+)?')
esc = html.escape
ON = ' class="pr-on"'


def numbers(text):
    """Every number in the text, so that 1,000.00 and 1000 compare equal."""
    return {float(n.replace(',', '')) for n in NUMBER.findall(text)}


def short(amount):
    return amount[:-3] if amount.endswith('.00') else amount


def plain(answer):
    """The saved answer without Markdown marks and in-app link addresses. No word is changed."""
    text = re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', answer)
    text = re.sub(r'\*\*(.+?)\*\*', r'\1', text).replace('`', '')
    text = re.sub(r'^#+ ', '', text, flags=re.M)
    return re.sub(r'^- ', '• ', text, flags=re.M)


def check(card, answer):
    known = numbers(answer['question'] + ' ' + answer['answer']) | numbers(' '.join(SAMPLE_FACTS))
    extra = numbers(card.get('headline', '') + ' ' + card['reason']) - known
    if extra:
        raise SystemExit(f"{card['id']}: {sorted(extra)} is not in the saved question or answer")


def question(card, answer):
    text, mark = esc(answer['question']), esc(card.get('highlight', ''))
    if mark:
        if mark not in text:
            raise SystemExit(f"{card['id']}: the highlight is not in the question")
        text = text.replace(mark, f'<mark>{mark}</mark>', 1)
    return text


def find(pattern, text, card):
    match = re.search(pattern, text, re.M)
    if not match:
        raise SystemExit(f"{card['id']}: the saved answer has no match for {pattern}")
    return match.groups()


def size_body(card, text):
    symbol, size, unit, _ = find(r'^(\S+): ([\d,.]+) (\w+), decided by (.+)\.$', text, card)
    before, = find(r'Size before costs: ([\d,.]+)', text, card)
    value, = find(r'Position value: (\$[\d,.]+)', text, card)
    loss, gain = find(r'Loss at the stop: (\$[\d,.]+); gain at the target: (\$[\d,.]+)', text, card)
    reward, = find(r'Reward-to-risk: ([\d.]+)', text, card)
    limits = re.findall(r'^• ([^\n]+?): ([\d,.]+) ' + unit + r'( \(decides\))?$', text.split('Largest size each limit allows')[1], re.M)
    most = max(float(n.replace(',', '')) for _, n, _ in limits)
    cut = '' if before == size else f'<s><span class="pr-sr">Size before costs and limits: </span>{before}</s>'
    bars = ''.join(
        f'<li{ON if on else ""}><span class="pr-row"><span>{esc(name)}{" (decides)" if on else ""}</span>'
        f'<span>{n} {unit}</span></span><span class="pr-track" aria-hidden="true"><span class="pr-bar" '
        f'style="width:{float(n.replace(",", "")) / most * 100:.1f}%"></span></span></li>' for name, n, on in limits)
    facts = ''.join(f'<div><dt>{k}</dt><dd>{v}</dd></div>' for k, v in (
        ('Loss at the stop', short(loss)), ('Gain at the target', short(gain)),
        ('Reward-to-risk', reward), ('Position value', short(value))))
    return (f'<div class="pr-split"><div><p class="pr-label">AlphaWeave answers</p>'
            f'<p class="pr-size">{cut}<strong>{size}</strong><span>{esc(symbol)} {unit}</span></p>'
            f'<p class="pr-reason">{esc(card["reason"])}</p></div>'
            f'<div><p class="pr-label">Largest size each limit allows</p><ul class="pr-limits">{bars}</ul></div></div>'
            f'<dl class="pr-facts">{facts}</dl><p class="pr-warn">A price gap can lose more than the stop.</p>')


def render(card, answer, anchor):
    check(card, answer)
    text = plain(answer['answer'])
    kind = card['type']
    if kind == 'size':
        body = size_body(card, text)
    else:
        body = (f'<p class="pr-label">AlphaWeave answers</p><p class="pr-headline">{esc(card["headline"])}</p>'
                f'<p class="pr-reason">{esc(card["reason"])}</p>')
    label = f' data-label="{esc(card["label"])}"' if 'label' in card else ''
    return (f'<article class="pr-card pr-type-{kind}{" pr-large" if card.get("large") else ""}" id="{anchor}"{label}>\n'
            f'<div class="pr-ask"><p class="pr-label">You ask</p><h3>{question(card, answer)}</h3></div>\n'
            f'<div class="pr-answer">{body}\n'
            f'<details><summary>Show the full answer</summary><p class="pr-full">{esc(text)}</p></details></div>\n</article>')


def main():
    answers = json.loads((HERE / 'answers.json').read_text(encoding='utf-8'))['answers']
    slots = {}
    for card in json.loads((HERE / 'cards.json').read_text(encoding='utf-8')):
        slots.setdefault((card['page'], card['slot']), []).append(card)
    for name in sorted({page for page, _ in slots}):
        path = SITE / name
        page = path.read_bytes().decode('utf-8')
        for (_, slot), cards in ((k, v) for k, v in slots.items() if k[0] == name):
            start, end = f'<!-- prompt-cards:{slot} -->', f'<!-- /prompt-cards:{slot} -->'
            if page.count(start) != 1 or page.count(end) != 1:
                raise SystemExit(f'{name}: expected one {start} and one {end}')
            built = '\n'.join(render(c, answers[c['id']], 'answer-' + c['id']) for c in cards)
            head, rest = page.split(start)
            page = head + start + '\n' + built + '\n' + end + rest.split(end)[1]
        path.write_bytes(page.encode('utf-8'))
        print(f"{name}: {sum(len(v) for k, v in slots.items() if k[0] == name)} cards")


if __name__ == '__main__':
    main()
