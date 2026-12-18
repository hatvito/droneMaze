/**
 * comp-app.js
 * 競賽控制器 (支援 AI 迷宮教練技能對接)
 */

import { Maze } from './maze.js';
import { DroneSimulator } from './simulator.js';
import { ALGORITHM_TEMPLATES } from './templates.js';
import { BenchmarkEngine } from './benchmark.js';

class CompetitionApp {
  constructor() {
    this.gameMode = 'fog';
    this.maze = new Maze(15, 15, 2026);
    this.maze.generate('prim', 2026);

    this.simulator = new DroneSimulator('compCanvas');
    this.injectHelperMethods();
    this.simulator.init(this.maze);
    this.simulator.gameMode = this.gameMode;

    this.editor = null;
    this.lastError = null;
    this.initEditor();
    this.bindEvents();
    this.rebuildMaze();
  }

  // 注入給學生的簡化感測 API
  injectHelperMethods() {
    const sim = this.simulator;
    sim.getVisitCount = function(dirStr) {
      if (!this.memory._visits) this.memory._visits = {};
      const pos = this.getRelativePos(dirStr);
      return this.memory._visits[pos.x + ',' + pos.y] || 0;
    };
  }

  initEditor() {
    const el = document.getElementById('code-editor');
    if (!el) return;
    this.editor = CodeMirror.fromTextArea(el, {
      mode: 'javascript',
      theme: 'dracula',
      lineNumbers: true,
      indentUnit: 2,
      tabSize: 2,
      autoCloseBrackets: true
    });
    this.editor.setValue(ALGORITHM_TEMPLATES.breadcrumbs_step1);
  }

  setGameMode(mode) {
    this.gameMode = mode;
    this.simulator.gameMode = mode;
    const btnKnown = document.getElementById('btn-mode-known');
    const btnFog = document.getElementById('btn-mode-fog');

    if (mode === 'known') {
      btnKnown.className = 'px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 bg-emerald-950 text-emerald-300 border border-emerald-700 shadow';
      btnFog.className = 'px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 text-slate-400 hover:text-slate-200';
    } else {
      btnFog.className = 'px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 bg-cyan-950 text-cyan-300 border border-cyan-700 shadow';
      btnKnown.className = 'px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 text-slate-400 hover:text-slate-200';
    }
    this.simulator.render();
  }

  rebuildMaze() {
    const size = parseInt(document.getElementById('select-maze-size').value, 10);
    const seed = parseInt(document.getElementById('input-seed').value, 10);
    const algo = document.getElementById('select-maze-algo').value;

    this.maze.cols = size;
    this.maze.rows = size;
    this.maze.generate(algo, seed);

    this.simulator.init(this.maze);
    this.simulator.gameMode = this.gameMode;
    this.updateTelemetry();
  }

  updateTelemetry() {
    document.getElementById('comp-pos').textContent = '(' + this.simulator.drone.x + ', ' + this.simulator.drone.y + ')';
    document.getElementById('comp-dir').textContent = this.simulator.heading;
    document.getElementById('comp-steps').textContent = this.simulator.steps;
    document.getElementById('comp-discovery').textContent = this.simulator.getDiscoveryRate() + '%';

    const setSensorUI = (id, isWall) => {
      const el = document.getElementById(id);
      if (isWall) {
        el.textContent = 'WALL';
        el.className = 'mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950 text-red-400 border border-red-800';
      } else {
        el.textContent = 'CLEAR';
        el.className = 'mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-400 border border-emerald-800';
      }
    };

    setSensorUI('sensor-front', this.simulator.isWallInFront());
    setSensorUI('sensor-right', this.simulator.isWallRight());
    setSensorUI('sensor-back', this.simulator.isWallBack());
    setSensorUI('sensor-left', this.simulator.isWallLeft());
  }

  // 自動組裝給「無人機迷宮領航教練技能」的求助卡
  generateAiSkillPrompt() {
    const sim = this.simulator;
    const code = this.editor ? this.editor.getValue() : '';
    const templateSelect = document.getElementById('select-comp-template');
    const taskName = templateSelect.options[templateSelect.selectedIndex].text;

    const frontState = sim.isWallInFront() ? 'WALL' : 'CLEAR';
    const rightState = sim.isWallRight() ? 'WALL' : 'CLEAR';
    const leftState  = sim.isWallLeft()  ? 'WALL' : 'CLEAR';

    let promptText = `【無人機迷宮求助】\n`;
    promptText += `- 挑戰關卡：${taskName}\n`;
    promptText += `- 當前座標：(${sim.drone.x}, ${sim.drone.y})，朝向：${sim.heading}\n`;
    promptText += `- 機載感測狀態：前方=${frontState}, 右方=${rightState}, 左方=${leftState}\n`;
    promptText += `- 累積步數：${sim.steps} 步\n`;
    if (this.lastError) {
      promptText += `- 執行報錯：${this.lastError}\n`;
    }
    if (this.editorMode === 'blockly') {
      promptText += `- 編輯模式：Blockly 積木模式（請用「積木步驟說明」引導我修改，避免給複雜的 JavaScript 語法）\n`;
    }
    promptText += `- 我的程式碼：\n\`\`\`javascript\n${code}\n\`\`\`\n`;
    promptText += `教練，我的無人機卡住了／不知道下一步該怎麼走，請給我下一個麵包屑思考線索！`;

    return promptText;
  }

  bindEvents() {
    document.getElementById('btn-mode-known').addEventListener('click', () => this.setGameMode('known'));
    document.getElementById('btn-mode-fog').addEventListener('click', () => this.setGameMode('fog'));

    document.getElementById('btn-rebuild-maze').addEventListener('click', () => this.rebuildMaze());
    document.getElementById('select-maze-size').addEventListener('change', () => this.rebuildMaze());
    document.getElementById('select-maze-algo').addEventListener('change', () => this.rebuildMaze());

    document.getElementById('btn-random-seed').addEventListener('click', () => {
      document.getElementById('input-seed').value = Math.floor(Math.random() * 90000) + 10000;
      this.rebuildMaze();
    });

    document.getElementById('select-comp-template').addEventListener('change', (e) => {
      const key = e.target.value;
      if (ALGORITHM_TEMPLATES[key] && this.editor) {
        this.editor.setValue(ALGORITHM_TEMPLATES[key]);
      }
    });

    document.getElementById('btn-comp-reset').addEventListener('click', () => {
      this.simulator.init(this.maze);
      this.simulator.gameMode = this.gameMode;
      this.updateTelemetry();
    });

    document.getElementById('btn-comp-run').addEventListener('click', () => this.runCustomCode());
    document.getElementById('btn-comp-benchmark').addEventListener('click', () => this.runBenchmark());

    document.getElementById('btn-editor-code').addEventListener('click', () => this.setEditorMode('code'));
    document.getElementById('btn-editor-blockly').addEventListener('click', () => this.setEditorMode('blockly'));

    // 技能求助彈窗與複製
    const modal = document.getElementById('modal-ai-prompt');
    const promptArea = document.getElementById('ai-prompt-content');
    const copyStatus = document.getElementById('copy-status');

    document.getElementById('btn-open-ai-prompt').addEventListener('click', () => {
      promptArea.value = this.generateAiSkillPrompt();
      copyStatus.classList.add('hidden');
      modal.classList.remove('hidden');
    });

    document.getElementById('btn-close-modal').addEventListener('click', () => {
      modal.classList.add('hidden');
    });

    document.getElementById('btn-copy-prompt').addEventListener('click', () => {
      promptArea.select();
      navigator.clipboard.writeText(promptArea.value).then(() => {
        copyStatus.classList.remove('hidden');
      });
    });
  }

  setEditorMode(mode) {
    this.editorMode = mode;
    const codeWrap = document.getElementById('code-editor-wrapper');
    const blocklyDiv = document.getElementById('blockly-div');
    const btnCode = document.getElementById('btn-editor-code');
    const btnBlockly = document.getElementById('btn-editor-blockly');

    if (mode === 'blockly') {
      codeWrap.classList.add('hidden');
      blocklyDiv.classList.remove('hidden');
      btnBlockly.className = 'px-2 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold transition';
      btnCode.className = 'px-2 py-0.5 rounded text-slate-400 hover:text-slate-200 transition';

      if (!this.blocklyWorkspace && typeof Blockly !== 'undefined') {
        this.blocklyWorkspace = Blockly.inject('blockly-div', {
          toolbox: window.DRONE_BLOCKLY_TOOLBOX,
          grid: { spacing: 20, length: 3, colour: '#334155', snap: true },
          zoom: { controls: true, wheel: true, startScale: 0.9 }
        });

        if (window.DRONE_BLOCKLY_DEFAULT_XML) {
          const xml = Blockly.utils.xml.textToDom(window.DRONE_BLOCKLY_DEFAULT_XML);
          Blockly.Xml.domToWorkspace(xml, this.blocklyWorkspace);
        }

        const syncBlocklyToCode = () => {
          const bodyCode = Blockly.JavaScript.workspaceToCode(this.blocklyWorkspace);
          const fullCode = `function nextAction(api) {\n${bodyCode}  return 'FORWARD';\n}`;
          if (this.editor) {
            this.editor.setValue(fullCode);
          }
        };

        this.blocklyWorkspace.addChangeListener(syncBlocklyToCode);
        syncBlocklyToCode();
      } else if (this.blocklyWorkspace) {
        Blockly.svgResize(this.blocklyWorkspace);
      }
    } else {
      blocklyDiv.classList.add('hidden');
      codeWrap.classList.remove('hidden');
      btnCode.className = 'px-2 py-0.5 rounded bg-emerald-600/30 text-emerald-300 font-bold transition';
      btnBlockly.className = 'px-2 py-0.5 rounded text-slate-400 hover:text-slate-200 transition';
      if (this.editor) this.editor.refresh();
    }
  }

  runCustomCode() {
    this.simulator.init(this.maze);
    this.simulator.gameMode = this.gameMode;
    this.lastError = null;

    const code = this.editor.getValue();
    try {
      const fn = new Function(code + '\n return nextAction;')();
      let steps = 0;
      const maxSteps = 1500;

      const loop = () => {
        if (!this.simulator.isGoalReached() && steps < maxSteps) {
          if (!this.simulator.memory._visits) this.simulator.memory._visits = {};
          const curKey = this.simulator.drone.x + ',' + this.simulator.drone.y;
          this.simulator.memory._visits[curKey] = (this.simulator.memory._visits[curKey] || 0) + 1;

          const act = fn(this.simulator);
          if (act === 'FORWARD') this.simulator.moveForward();
          else if (act === 'LEFT') { this.simulator.turnLeft(); this.simulator.moveForward(); }
          else if (act === 'RIGHT') { this.simulator.turnRight(); this.simulator.moveForward(); }
          else if (act === 'U_TURN') { this.simulator.uTurn(); this.simulator.moveForward(); }
          steps++;
          this.simulator.render();
          this.updateTelemetry();
          setTimeout(loop, 40);
        } else if (this.simulator.isGoalReached()) {
          confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
        }
      };
      loop();
    } catch (err) {
      this.lastError = err.message;
      alert('語法或執行有問題：' + err.message + '\n\n💡 提示：您可以點擊右上角「呼叫 AI 領航教練」求助！');
    }
  }

  runBenchmark() {
    const tbody = document.getElementById('benchmark-body');
    tbody.innerHTML = '<tr><td colspan="7" class="p-4 text-center text-sky-400 animate-pulse">評測運行中...</td></tr>';

    const customCode = this.editor.getValue();
    const results = BenchmarkEngine.run(this.maze, customCode);

    tbody.innerHTML = '';
    results.forEach((res, idx) => {
      const tr = document.createElement('tr');
      tr.className = idx === 0 ? 'bg-emerald-950/30 font-bold' : 'hover:bg-slate-900/50';
      const rank = idx === 0 ? '🥇 冠軍' : idx === 1 ? '🥈 亞軍' : idx === 2 ? '🥉 季軍' : (idx + 1);
      const status = res.success
        ? '<span class="text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded text-xs border border-emerald-800">成功脫逃</span>'
        : '<span class="text-red-400 bg-red-950 px-2 py-0.5 rounded text-xs border border-red-800">失敗/超時</span>';

      const score = res.success ? Math.max(10, 1000 - res.steps * 3 - Math.floor(res.time)) : 0;

      tr.innerHTML = `
        <td class="p-3 text-center">${rank}</td>
        <td class="p-3 text-sky-300">${res.name}</td>
        <td class="p-3 text-center">${status}</td>
        <td class="p-3 text-right text-cyan-400">${res.discovery}%</td>
        <td class="p-3 text-right">${res.steps} 步</td>
        <td class="p-3 text-right text-amber-400">${res.time.toFixed(2)} ms</td>
        <td class="p-3 text-center text-emerald-400">${score} 分</td>
      `;
      tbody.appendChild(tr);
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) lucide.createIcons();
  new CompetitionApp();
});
