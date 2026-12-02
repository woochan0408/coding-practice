"""
문제 JSON 생성기.

새 문제를 추가하려면 PROBLEMS에 항목 하나를 추가하고 실행한다.
    python3 tools/build_problems.py

- ref: 정답 함수. 숨은 테스트의 기대값을 이걸로 계산한다.
- examples: 문제에 보이는 입출력 예 (args 리스트)
- hidden: 숨은 테스트 입력을 만드는 함수 (args 리스트들을 반환)
"""
import json
import random
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "problems"
random.seed(20261202)


# ---------- 1. 눈 치우기 로봇 ----------
def ref_snow(board, commands):
    n, m = len(board), len(board[0])
    directions = [(0, 1), (1, 0), (0, -1), (-1, 0)]
    r = c = d = 0
    visited = {(0, 0)}
    total = int(board[0][0])
    for ch in commands:
        if ch == "L":
            d = (d - 1) % 4
        elif ch == "R":
            d = (d + 1) % 4
        else:
            nr, nc = r + directions[d][0], c + directions[d][1]
            if 0 <= nr < n and 0 <= nc < m and board[nr][nc] != "#":
                r, c = nr, nc
                if (r, c) not in visited:
                    visited.add((r, c))
                    total += int(board[r][c])
            else:
                d = (d + 1) % 4
    return total


def hidden_snow():
    cases = [[["7"], "F"], [["0"], "LLLL"], [["5#", "#9"], "FFFF"], [["123"], "FFFFRRF"]]
    for _ in range(25):
        n, m = random.randint(1, 8), random.randint(1, 8)
        rows = ["".join(random.choice("0123456789#") for _ in range(m)) for _ in range(n)]
        rows[0] = str(random.randint(0, 9)) + rows[0][1:]
        cmd = "".join(random.choice("FFFLR") for _ in range(random.randint(1, 60)))
        cases.append([rows, cmd])
    rows = ["".join(random.choice("0123456789" * 3 + "#") for _ in range(50)) for _ in range(50)]
    rows[0] = "9" + rows[0][1:]
    cases.append([rows, "".join(random.choice("FFFFLR") for _ in range(1000))])
    return cases


# ---------- 2. 징검다리 건너기 ----------
def ref_stones(stones):
    n = len(stones)
    neg = float("-inf")
    one = [neg] * n  # 1칸 점프로 도착(또는 시작)
    two = [neg] * n  # 2칸 점프로 도착
    one[0] = stones[0]
    for i in range(1, n):
        one[i] = max(one[i - 1], two[i - 1]) + stones[i]
        if i >= 2:
            two[i] = one[i - 2] + stones[i]
    return max(one[-1], two[-1])


def hidden_stones():
    cases = [[[5]], [[-3]], [[1, -1]], [[-5, -5, -5]], [[0, 0, 0, 0]], [[10, -100, -100, -100, 10]]]
    for _ in range(20):
        n = random.randint(1, 30)
        cases.append([[random.randint(-20, 20) for _ in range(n)]])
    cases.append([[random.randint(-10000, 10000) for _ in range(100000)]])
    cases.append([[-10000] * 100000])
    return cases


# ---------- 3. 지각 직전의 횡단보도 ----------
def ref_crosswalk(board):
    n, m = len(board), len(board[0])
    for i in range(n):
        for j in range(m):
            if board[i][j] == "S":
                s = (i, j)
    dist = [[[-1, -1] for _ in range(m)] for _ in range(n)]
    dist[s[0]][s[1]][0] = 0
    dq = deque([(s[0], s[1], 0)])
    while dq:
        r, c, p = dq.popleft()
        t = dist[r][c][p]
        if board[r][c] == "E":
            return t
        for dr, dc in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc, np_ = r + dr, c + dc, (t + 1) % 2
            if 0 <= nr < n and 0 <= nc < m and board[nr][nc] != "#":
                if board[nr][nc] == "C" and np_ == 1:
                    continue
                if dist[nr][nc][np_] == -1:
                    dist[nr][nc][np_] = t + 1
                    dq.append((nr, nc, np_))
    return -1


def rand_grid(n, m, wall=0.2, cross=0.2):
    g = [[random.choices(".#C", [1 - wall - cross, wall, cross])[0] for _ in range(m)] for _ in range(n)]
    cells = random.sample([(i, j) for i in range(n) for j in range(m)], 2)
    g[cells[0][0]][cells[0][1]] = "S"
    g[cells[1][0]][cells[1][1]] = "E"
    return ["".join(r) for r in g]


def hidden_crosswalk():
    cases = [[["SE"]], [["S#E"]], [["SCE"]], [["S", "C", "C", "E"]], [["SC", "CE"]]]
    for _ in range(25):
        cases.append([rand_grid(random.randint(1, 8), random.randint(2, 8))])
    big = rand_grid(300, 300, wall=0.15, cross=0.25)
    cases.append([big])
    return cases


# ---------- 4. 야근 분배 ----------
def ref_overtime(tasks, k):
    lo, hi = max(tasks), sum(tasks)
    while lo < hi:
        mid = (lo + hi) // 2
        cnt, cur = 1, 0
        for t in tasks:
            if cur + t > mid:
                cnt += 1
                cur = t
            else:
                cur += t
        if cnt <= k:
            hi = mid
        else:
            lo = mid + 1
    return lo


def hidden_overtime():
    cases = [[[5], 1], [[1, 1, 1], 1], [[1, 1, 1], 3], [[10, 1, 1, 1], 2], [[1, 2, 3, 4, 5], 5]]
    for _ in range(20):
        n = random.randint(1, 30)
        arr = [random.randint(1, 50) for _ in range(n)]
        cases.append([arr, random.randint(1, n)])
    arr = [random.randint(1, 10000) for _ in range(100000)]
    cases.append([arr, 37])
    cases.append([[10000] * 100000, 1])
    return cases


PROBLEMS = [
    {
        "id": "snow-robot",
        "title": "눈 치우기 로봇",
        "type": "구현",
        "level": "Lv. 2",
        "params": ["board", "commands"],
        "template": "def solution(board, commands):\n    answer = 0\n    return answer\n",
        "ref": ref_snow,
        "examples": [
            [["352", "1#4", "908"], "FFRFFRFF"],
            [["352", "1#4", "908"], "FFFF"],
            [["10", "#9"], "FLFRF"],
        ],
        "hidden": hidden_snow,
        "description": """
<h3>문제 설명</h3>
<p>밤새 눈이 내린 주차장을 로봇이 치우려고 합니다. 주차장은 격자 모양이고, <code>board</code>의 각 칸은 다음 중 하나입니다.</p>
<ul>
  <li><code>'0'</code> ~ <code>'9'</code>: 그 칸에 쌓인 눈의 양</li>
  <li><code>'#'</code>: 기둥. 로봇이 들어갈 수 없습니다.</li>
</ul>
<p>로봇은 왼쪽 위 칸 <code>(0, 0)</code>에서 <b>오른쪽(동쪽)</b>을 바라보며 시작하고, 시작 칸의 눈을 바로 치웁니다. 이후 <code>commands</code>의 명령을 앞에서부터 하나씩 수행합니다.</p>
<ul>
  <li><code>'F'</code>: 바라보는 방향으로 한 칸 이동합니다.</li>
  <li><code>'L'</code>: 제자리에서 왼쪽으로 90도 돕니다.</li>
  <li><code>'R'</code>: 제자리에서 오른쪽으로 90도 돕니다.</li>
</ul>
<p class="callout"><code>'F'</code>를 수행할 때 앞 칸이 격자 밖이거나 기둥이면, 로봇은 이동하지 않고 <b>오른쪽으로 90도 돕니다.</b></p>
<p>로봇은 어떤 칸에 처음 들어가면 그 칸의 눈을 모두 치웁니다. 이미 치운 칸에 다시 들어가면 치울 눈이 없습니다. 모든 명령을 수행한 뒤 로봇이 치운 눈의 총량을 return 하도록 solution 함수를 완성해주세요.</p>
<h3>제한사항</h3>
<ul>
  <li>1 ≤ <code>board</code>의 세로 길이, 가로 길이 ≤ 50</li>
  <li><code>board</code>의 모든 행은 길이가 같습니다.</li>
  <li><code>board[0][0]</code>은 <code>'#'</code>이 아닙니다.</li>
  <li>1 ≤ <code>commands</code>의 길이 ≤ 1,000</li>
  <li><code>commands</code>는 <code>'F'</code>, <code>'L'</code>, <code>'R'</code>로만 이루어져 있습니다.</li>
</ul>
<h3>입출력 예 설명</h3>
<p><b>입출력 예 #2</b></p>
<p>시작 칸에서 3을 치우고, 오른쪽으로 두 칸 가며 5와 2를 치웁니다. 세 번째 <code>'F'</code>에서는 앞이 격자 밖이라 이동하지 않고 오른쪽으로 돌아 아래를 바라봅니다. 마지막 <code>'F'</code>로 한 칸 내려가 4를 치웁니다. 3 + 5 + 2 + 4 = 14입니다.</p>
""",
    },
    {
        "id": "stepping-stones",
        "title": "징검다리 건너기",
        "type": "DP",
        "level": "Lv. 2",
        "params": ["stones"],
        "template": "def solution(stones):\n    answer = 0\n    return answer\n",
        "ref": ref_stones,
        "examples": [[[3, -5, 4, -2, 6]], [[5, -1, -1, -1, 5]], [[2, -10, -10, 3]]],
        "hidden": hidden_stones,
        "description": """
<h3>문제 설명</h3>
<p>개울에 징검다리 돌이 한 줄로 놓여 있고, 각 돌에는 점수가 적혀 있습니다. 점수는 음수일 수도 있습니다. <code>stones[i]</code>는 i번째 돌의 점수입니다.</p>
<p>당신은 0번 돌 위에서 시작하고, 0번 돌의 점수를 얻습니다. 한 번에 <b>1칸 또는 2칸</b> 앞의 돌로 뛸 수 있으며, 밟은 돌의 점수를 얻습니다. 반드시 마지막 돌에 도착해야 합니다.</p>
<p class="callout">2칸 점프는 힘이 많이 들어서 <b>2칸 점프를 연속으로 두 번 할 수는 없습니다.</b> 2칸을 뛰었다면 다음 점프는 반드시 1칸이어야 합니다.</p>
<p>마지막 돌에 도착했을 때 얻을 수 있는 점수 합의 최댓값을 return 하도록 solution 함수를 완성해주세요.</p>
<h3>제한사항</h3>
<ul>
  <li>1 ≤ <code>stones</code>의 길이 ≤ 100,000</li>
  <li>-10,000 ≤ <code>stones[i]</code> ≤ 10,000</li>
</ul>
<h3>입출력 예 설명</h3>
<p><b>입출력 예 #1</b></p>
<p>0번(3) → 2칸 → 2번(4) → 1칸 → 3번(-2) → 1칸 → 4번(6)으로 가면 3 + 4 - 2 + 6 = 11입니다. 2번에서 4번으로 바로 2칸을 뛰면 -2를 피할 수 있지만, 직전에도 2칸을 뛰었기 때문에 그렇게 할 수 없습니다.</p>
<p><b>입출력 예 #2</b></p>
<p>0번(5) → 2칸 → 2번(-1) → 1칸 → 3번(-1) → 2칸 → 4번(5)으로 가면 8입니다. -1을 하나도 밟지 않는 방법은 없습니다.</p>
""",
    },
    {
        "id": "crosswalk",
        "title": "지각 직전의 횡단보도",
        "type": "BFS",
        "level": "Lv. 3",
        "params": ["board"],
        "template": "def solution(board):\n    answer = -1\n    return answer\n",
        "ref": ref_crosswalk,
        "examples": [[["SC.E"]], [["SCCE"]], [["S.CC.", ".#.#.", "...CE"]]],
        "hidden": hidden_crosswalk,
        "description": """
<h3>문제 설명</h3>
<p>우찬이는 출근길에 늦었습니다. 지도 <code>board</code>는 격자 모양이고, 각 칸은 다음 중 하나입니다.</p>
<ul>
  <li><code>'S'</code>: 출발점. 시각 0에 여기 있습니다.</li>
  <li><code>'E'</code>: 회사</li>
  <li><code>'.'</code>: 길</li>
  <li><code>'#'</code>: 건물. 들어갈 수 없습니다.</li>
  <li><code>'C'</code>: 횡단보도</li>
</ul>
<p>매 초마다 우찬이는 <b>상하좌우 한 칸으로 이동하거나, 제자리에서 1초 기다릴 수 있습니다.</b> 격자 밖으로는 나갈 수 없습니다.</p>
<p class="callout">횡단보도는 신호등 때문에 <b>시각이 짝수일 때만</b> 그 칸 위에 있을 수 있습니다. 홀수 시각에 횡단보도 칸에 들어가거나 머물러 있으면 안 됩니다.</p>
<p>회사에 도착하는 가장 빠른 시각을 return 하도록 solution 함수를 완성해주세요. 도착할 수 없으면 -1을 return 합니다.</p>
<h3>제한사항</h3>
<ul>
  <li>1 ≤ <code>board</code>의 세로 길이, 가로 길이 ≤ 1,000</li>
  <li><code>board</code>의 모든 행은 길이가 같습니다.</li>
  <li><code>'S'</code>와 <code>'E'</code>는 정확히 하나씩 있습니다.</li>
</ul>
<h3>입출력 예 설명</h3>
<p><b>입출력 예 #1</b></p>
<p>바로 오른쪽으로 가면 시각 1(홀수)에 횡단보도에 서게 되어 안 됩니다. 출발점에서 1초 기다린 뒤 시각 2에 횡단보도, 시각 3에 길, 시각 4에 회사에 도착합니다.</p>
<p><b>입출력 예 #2</b></p>
<p>왜 도착할 수 없는지 직접 생각해 보세요.</p>
""",
    },
    {
        "id": "overtime",
        "title": "야근 분배",
        "type": "이분탐색",
        "level": "Lv. 3",
        "params": ["tasks", "k"],
        "template": "def solution(tasks, k):\n    answer = 0\n    return answer\n",
        "ref": ref_overtime,
        "examples": [[[7, 2, 5, 10, 8], 2], [[1, 2, 3, 4, 5], 2], [[4, 4, 4, 4], 4]],
        "hidden": hidden_overtime,
        "description": """
<h3>문제 설명</h3>
<p>팀장인 당신은 오늘 처리해야 할 업무 목록을 받았습니다. <code>tasks[i]</code>는 i번째 업무에 걸리는 시간이고, 업무는 <b>주어진 순서대로</b> 처리해야 합니다.</p>
<p>팀원 <code>k</code>명에게 업무를 나눠 주려고 합니다. 각 팀원은 목록에서 <b>연속된 업무 묶음</b>을 맡습니다. 예를 들어 첫 번째 팀원이 0~2번, 두 번째 팀원이 3~4번을 맡는 식이며, 순서를 바꾸거나 건너뛸 수 없습니다. 업무를 하나도 맡지 않는 팀원이 있어도 됩니다.</p>
<p>모두가 일찍 퇴근할 수 있도록, <b>가장 오래 일하는 팀원의 업무 시간</b>을 최소로 만들려고 합니다. 그 최솟값을 return 하도록 solution 함수를 완성해주세요.</p>
<h3>제한사항</h3>
<ul>
  <li>1 ≤ <code>tasks</code>의 길이 ≤ 100,000</li>
  <li>1 ≤ <code>tasks[i]</code> ≤ 10,000</li>
  <li>1 ≤ <code>k</code> ≤ <code>tasks</code>의 길이</li>
</ul>
<h3>입출력 예 설명</h3>
<p><b>입출력 예 #1</b></p>
<p>[7, 2, 5] / [10, 8]로 나누면 두 팀원의 업무 시간은 14와 18이고, 가장 오래 일하는 팀원은 18시간 일합니다. 이보다 작게 만드는 방법은 없습니다.</p>
""",
    },
]


def main():
    index = []
    for p in PROBLEMS:
        ref = p["ref"]
        examples = [{"args": a, "expected": ref(*json.loads(json.dumps(a)))} for a in p["examples"]]
        hidden = [{"args": a, "expected": ref(*json.loads(json.dumps(a)))} for a in p["hidden"]()]
        data = {
            "id": p["id"], "title": p["title"], "type": p["type"], "level": p["level"],
            "params": p["params"], "template": p["template"],
            "description": p["description"].strip(),
            "examples": examples, "hidden": hidden,
        }
        (OUT / f"{p['id']}.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
        index.append({k: p[k] for k in ("id", "title", "type", "level")})
        print(f"{p['id']}: 예제 {len(examples)}개, 숨은 테스트 {len(hidden)}개, 예제 정답 {[e['expected'] for e in examples]}")
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
