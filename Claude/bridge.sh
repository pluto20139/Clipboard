#!/bin/bash
# 桥接脚本 — 执行我写的命令并把结果传回来
cd "$(dirname "$0")"

CMD_FILE="cmd.txt"
OUT_FILE="out.txt"

if [ ! -f "$CMD_FILE" ]; then
  echo "没有待执行的命令 (cmd.txt 不存在)"
  echo "等待我在 cmd.txt 中写入命令后，再运行 bash bridge.sh"
  exit 0
fi

CMD=$(cat "$CMD_FILE")
rm "$CMD_FILE"

echo "▶ 执行: $CMD"
echo ""
eval "$CMD" 2>&1
EXIT_CODE=$?
echo ""
echo "--- 退出码: $EXIT_CODE ---"
