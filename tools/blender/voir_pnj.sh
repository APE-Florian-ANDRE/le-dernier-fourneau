#!/bin/bash
# Construit un villageois et sort deux planches : corps entier et visage. ./voir_pnj.sh n_lise 1.56 [.17]
cd "$(dirname "$0")" || exit 1
./run.sh "$1" -- --views front,quarter,back --res 480x640 | grep -E "File|Err|détail|triang|expo|sol|dim|poids"
./run.sh "$1" --view -- --views front,quarter,side --focus "0,-.02,$2,${3:-.17}" --frames "Talk:.02,.05;Idle:.0944" --yaw 15 --res 560x560 --cols 3 --suffix _visage | grep -E "File|Err"
exit 0
