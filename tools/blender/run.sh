#!/bin/bash
# Construit puis contrôle un modèle : ./run.sh f_piocheur [options de build] [-- options de verify]
cd "$(dirname "$0")" || exit 1
B=/Applications/Blender.app/Contents/MacOS/Blender
m=$1; shift
b=(); while [ $# -gt 0 ] && [ "$1" != "--" ]; do b+=("$1"); shift; done; shift
[ "${b[0]}" = "--view" ] || "$B" -b --python build.py -- "$m" "${b[@]}" 2>&1 | grep -E "fourneau\]|Error|error|Traceback|File |^\s+\w+.*Exception" 
"$B" -b --python verify.py -- "$m" "$@" 2>&1 | grep -E "verif\]|Error|Traceback|File "
