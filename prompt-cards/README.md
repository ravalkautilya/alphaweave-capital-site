# Prompt cards

The website shows questions people can ask AlphaWeave and the answers the app gave.

To add a question:

1. Ask it in the app on sample data. Copy the question and the full answer into `answers.json` under a new id. Never write an answer by hand.
2. Add one line to `cards.json`: page, slot, id, type (`size`, `text` or `refusal`), a reason, and a headline unless the type is `size`.
3. Run `python prompt-cards/build.py` and open the page.

The script reads sizes, limits and amounts from the saved answer. It stops if a headline or reason uses a number that is not in the question or the answer. A slot is a pair of `<!-- prompt-cards:name -->` comments in the page. Do not edit between them: the script replaces what is there.

## Conversations on the Assistant page

`chats.json` holds the conversations: each question, the tools the app reported (`tool_trace`), the recorded answer, and `show`, the parts of the answer that appear in the chat. Entries marked `replay` hold text from a demo walkthrough page instead of an Assistant answer, and the page says so.

To add one, ask the question in the app on sample data, copy the question, tools and answer, choose the parts to show, and run `python prompt-cards/build_chats.py`. It stops if a shown part is not in the recorded answer. Do not edit between the `<!-- chats -->` comments.
