# Data behind the market charts

`prices-2026.json`: Yahoo Finance daily open, high, low, close and volume, October 1, 2025 to December 31, 2026, fetched January 1, 2027. Adjusted for splits, not dividends.

`boeing-ai-stop.json`: Boeing daily prices from Yahoo Finance and two replays made with the app's `compare_on_frame` (buy when the close is above the 20-day average, sell when it is below, 25% of cash, 5 basis points a side), one without a stop and one with the 5% stop that the live AI proposed in the recorded run. They reproduce that run's results: first dates -2.05% and -2.29%, kept-back dates -2.79% and -1.96% (8 finished trades each).
