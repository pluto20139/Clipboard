import re
import sys

filepath = sys.argv[1]
with open(filepath, 'rb') as f:
    data = f.read()

# Find PNG signatures
png_positions = [m.start() for m in re.finditer(b'\x89PNG', data)]
print(f'Found {len(png_positions)} PNG images')
print('First 20 PNG positions:', png_positions[:20])

# Find all readable Chinese text (UTF-8 encoded)
targets = ['慧充电', '慧降险', '道路救援', '慧学习', '维修保养', '年检查询', '慧E行', '车辆违章', '车辆保险', '积分中心', '积分商城', '慧盾联盟', '车友故事', '消息中心']
for t in targets:
    utf8_bytes = t.encode('utf-8')
    pos = data.find(utf8_bytes)
    if pos >= 0:
        print(f'Found "{t}" (UTF-8) at position {pos}')
    else:
        utf16_bytes = t.encode('utf-16-le')
        pos = data.find(utf16_bytes)
        if pos >= 0:
            print(f'Found "{t}" (UTF-16) at position {pos}')
        else:
            print(f'NOT FOUND: "{t}"')
