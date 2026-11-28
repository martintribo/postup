# strictly <=2 browsers
LIST=$(realpath "$1"); . "$(dirname "$0")/chrome.sh"
while read n q s; do bash gen/shot1.sh $n "$q" $s & bash -c 'read n q s; [ -n "$n" ] && bash gen/shot1.sh $n "$q" $s' <<< "" ; wait; done < "$LIST"
