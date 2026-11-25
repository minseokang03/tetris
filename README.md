# NEON STACK — Tetris

Python 3.12로 구동하는 서버가 정적 파일을 제공하고, 브라우저에서 게임 전체를 실행하는 단일 페이지 테트리스입니다.

## 실행

```bash
cd /home/ddwu_20230842/prj/tetris
uv sync --python 3.12
uv run python server.py
```

프로젝트에 등록된 엔트리포인트 `uv run tetris`로도 실행할 수 있습니다. 브라우저에서 http://127.0.0.1:8000 으로 접속하세요. 포트 변경은 `PORT=8080 uv run python server.py`, 외부 인터페이스 바인딩은 `HOST=0.0.0.0 uv run python server.py`로 설정할 수 있습니다.

## 조작

- 좌/우: ←/→ 또는 A/D
- 회전: ↑, W, X
- 소프트 드롭: ↓ 또는 S
- 하드 드롭: Space
- 시작/재시작: Enter 또는 Space
- 일시정지/계속: P 또는 Esc

## 검사

`node --test tests/test_game.js` 로 게임 엔진 테스트를 실행합니다.
