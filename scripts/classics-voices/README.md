# Studio voices for Cranky Classics(ish)

The Classics page's VOICES button cycles ORIGINAL (the device's voices, the default), STUDIO (these recordings) and OFF.

To record again after changing lines:

1. Refresh the line lists: `king-lines.json` and `peter-lines.json` are every line of the two plays (scene number, line number, speaker, text, seconds available). `gps-lines.json` comes from `scripts/gps-film/script.json`.
2. `python3 lexicon_plus.py <kokoro dir> <new dir> *-lines.json` makes a copy of the voice model whose dictionary has the words it would otherwise skip without telling you. Anything listed as STILL MISSING needs adding to `EXTRA` in that file.
3. For each of king, peter, gps: `KOKORO_DIR=<new dir> WHISPER_DIR=... python3 scripts/hd-voices/render.py scripts/classics-voices/<name>-lines.json scripts/hd-voices/cast.json shows/classics/audio/<name>`
4. `python3 install.py` adds the Spirit's echo and writes the clip list into `shows/classics.html`.

Kevin and the King in Yellow only bark, so they have no clips. A line with no clip falls back to the device voice.
