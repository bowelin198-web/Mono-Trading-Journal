#!/bin/sh
cd -P -- "$(dirname -- "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1
then
  printf '%s\n' '需要 Python 3。请查看 README.txt 中的其他打开方式。'
  exit 1
fi
exec python3 start.py
