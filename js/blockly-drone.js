/**
 * js/blockly-drone.js
 * 無人機迷宮專用 Blockly 積木定義與 JavaScript 產生器
 */

(function () {
  if (typeof Blockly === 'undefined') return;

  // 1. 定義無人機感測器積木 (Boolean)
  const sensorBlocks = [
    { type: 'drone_wall_front', message0: '前方有牆壁？', colour: 210 },
    { type: 'drone_wall_right', message0: '右方有牆壁？', colour: 210 },
    { type: 'drone_wall_left',  message0: '左方有牆壁？', colour: 210 },
    { type: 'drone_wall_back',  message0: '後方有牆壁？', colour: 210 }
  ];

  sensorBlocks.forEach(b => {
    Blockly.Blocks[b.type] = {
      init: function () {
        this.appendDummyInput().appendField(b.message0);
        this.setOutput(true, 'Boolean');
        this.setColour(b.colour);
        this.setTooltip('偵測無人機感測器方向是否有牆壁');
      }
    };
  });

  // 2. 定義無人機動作回傳積木 (Statement)
  const actionBlocks = [
    { type: 'drone_action_forward', message0: '✈️ 決定動作：往前飛 (FORWARD)', colour: 140 },
    { type: 'drone_action_right',   message0: '↪️ 決定動作：右轉並往前 (RIGHT)', colour: 140 },
    { type: 'drone_action_left',    message0: '↩️ 決定動作：左轉並往前 (LEFT)', colour: 140 },
    { type: 'drone_action_uturn',   message0: '🔄 決定動作：迴轉並往前 (U_TURN)', colour: 140 }
  ];

  actionBlocks.forEach(b => {
    Blockly.Blocks[b.type] = {
      init: function () {
        this.appendDummyInput().appendField(b.message0);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(b.colour);
        this.setTooltip('回傳這一步無人機要執行的飛行動作');
      }
    };
  });

  // 3. JavaScript 程式碼產生器 (相容 Blockly v10+ 與舊版)
  const gen = Blockly.JavaScript;
  const registerGen = (type, fn) => {
    if (gen.forBlock) {
      gen.forBlock[type] = fn;
    } else {
      gen[type] = fn;
    }
  };

  const ORDER_ATOMIC = gen.ORDER_ATOMIC || 0;
  registerGen('drone_wall_front', () => ['api.isWallInFront()', ORDER_ATOMIC]);
  registerGen('drone_wall_right', () => ['api.isWallRight()', ORDER_ATOMIC]);
  registerGen('drone_wall_left',  () => ['api.isWallLeft()', ORDER_ATOMIC]);
  registerGen('drone_wall_back',  () => ['api.isWallBack()', ORDER_ATOMIC]);

  registerGen('drone_action_forward', () => "return 'FORWARD';\n");
  registerGen('drone_action_right',   () => "return 'RIGHT';\n");
  registerGen('drone_action_left',    () => "return 'LEFT';\n");
  registerGen('drone_action_uturn',   () => "return 'U_TURN';\n");

  // 4. Toolbox 工具箱設定
  window.DRONE_BLOCKLY_TOOLBOX = {
    kind: 'categoryToolbox',
    contents: [
      {
        kind: 'category',
        name: '✈️ 無人機動作',
        colour: '140',
        contents: [
          { kind: 'block', type: 'drone_action_forward' },
          { kind: 'block', type: 'drone_action_right' },
          { kind: 'block', type: 'drone_action_left' },
          { kind: 'block', type: 'drone_action_uturn' }
        ]
      },
      {
        kind: 'category',
        name: '📡 機載感測器',
        colour: '210',
        contents: [
          { kind: 'block', type: 'drone_wall_front' },
          { kind: 'block', type: 'drone_wall_right' },
          { kind: 'block', type: 'drone_wall_left' },
          { kind: 'block', type: 'drone_wall_back' }
        ]
      },
      {
        kind: 'category',
        name: '🔀 邏輯判斷',
        colour: '210',
        contents: [
          { kind: 'block', type: 'controls_if' },
          { kind: 'block', type: 'logic_operation' },
          { kind: 'block', type: 'logic_negate' },
          { kind: 'block', type: 'logic_boolean' }
        ]
      }
    ]
  };

  // 5. 預設起始積木 (右手法則範例)
  window.DRONE_BLOCKLY_DEFAULT_XML = `
    <xml xmlns="https://developers.google.com/blockly/xml">
      <block type="controls_if" x="20" y="20">
        <mutation elseif="2" else="1"></mutation>
        <value name="IF0">
          <block type="logic_negate">
            <value name="BOOL">
              <block type="drone_wall_right"></block>
            </value>
          </block>
        </value>
        <statement name="DO0">
          <block type="drone_action_right"></block>
        </statement>
        <value name="IF1">
          <block type="logic_negate">
            <value name="BOOL">
              <block type="drone_wall_front"></block>
            </value>
          </block>
        </value>
        <statement name="DO1">
          <block type="drone_action_forward"></block>
        </statement>
        <value name="IF2">
          <block type="logic_negate">
            <value name="BOOL">
              <block type="drone_wall_left"></block>
            </value>
          </block>
        </value>
        <statement name="DO2">
          <block type="drone_action_left"></block>
        </statement>
        <statement name="ELSE">
          <block type="drone_action_uturn"></block>
        </statement>
      </block>
    </xml>
  `;
})();
