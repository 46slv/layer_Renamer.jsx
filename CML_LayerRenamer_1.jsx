// =============================================================================
//  CML_LayerRenamer.jsx  v3
//  Cumuloworks naming convention 対応 Layer Renamer
//
//  命名フォーマット:
//    [シーケンス]_[用途コード]_[レイヤー名]_[通番]
//    例: 2A_FX_glow_001
//
//  レイヤー名に [layer] と入力すると元のレイヤー名に置換されます。
//  例: TEXT / [layer]_lyric → 元の名前が "A_cut" なら "2A_TEXT_A_cut_lyric_001"
// =============================================================================

(function () {

// ─────────────────────────────────────────────
//  定数
// ─────────────────────────────────────────────

var SEQ_LIST = [
    "op","intro",
    "1A","1B","pre","1C",
    "intl",
    "2A","2B","2C",
    "bridge","3C",
    "outro","tail"
];

var CODES = ["FX","BG","NULL","SHAPE","ILLST","TEXT"];

var DEFAULTS = {
    FX:    ["glow","diffusion","color","blur","noise","grain",
            "distortion","lightray","chromab","vignette","streak","particle"],
    BG:    ["sky","ground","cloud","mountain","ocean","city",
            "room","gradient","pattern","env"],
    NULL:  ["ctrl","root","pivot","offset","track","anchor","camera"],
    SHAPE: ["rect","circle","line","mask","fill","stroke","path","arrow","frame"],
    ILLST: ["main","sub","char","prop","shadow","hilight","detail","logo"],
    TEXT:  ["title","body","caption","lyric","credit","bubble","label","subtitle","[layer]"],
};

var DATA_FILE = (new File($.fileName)).parent.fsName
    + "/CML_LayerRenamer_data.json";

// ─────────────────────────────────────────────
//  データ永続化
// ─────────────────────────────────────────────

function objToJSON(o) {
    if (o === null || o === undefined) return "null";
    if (typeof o === "boolean")  return o ? "true" : "false";
    if (typeof o === "number")   return String(o);
    if (typeof o === "string")
        return '"' + o.replace(/\\/g,"\\\\").replace(/"/g,'\\"')
                       .replace(/\n/g,"\\n").replace(/\r/g,"\\r") + '"';
    if (o instanceof Array) {
        var a = [];
        for (var i = 0; i < o.length; i++) a.push(objToJSON(o[i]));
        return "[" + a.join(",") + "]";
    }
    if (typeof o === "object") {
        var p = [];
        for (var k in o) if (o.hasOwnProperty(k))
            p.push(objToJSON(k) + ":" + objToJSON(o[k]));
        return "{" + p.join(",") + "}";
    }
    return "null";
}

function loadData() {
    var d = { tags:{} };
    try {
        var f = new File(DATA_FILE);
        if (f.exists) { f.open("r"); d = eval("(" + f.read() + ")"); f.close(); }
    } catch(e) {}
    if (!d.tags) d.tags = {};
    for (var ci = 0; ci < CODES.length; ci++) {
        var c = CODES[ci];
        if (!d.tags[c]) d.tags[c] = DEFAULTS[c].slice();
    }
    return d;
}

function saveData(d) {
    try {
        var f = new File(DATA_FILE);
        f.open("w"); f.write(objToJSON(d)); f.close();
    } catch(e) { alert("保存失敗:\n" + e); }
}

// ─────────────────────────────────────────────
//  ユーティリティ
// ─────────────────────────────────────────────

function zeroPad(n, digits) {
    var s = String(parseInt(n, 10) || 1);
    while (s.length < digits) s = "0" + s;
    return s;
}

function findMaxSerial(comp, prefix) {
    var max = 0;
    var re  = new RegExp(
        "^" + prefix.replace(/[-\/\\^$*+?.()|[\]{}]/g,"\\$&") + "(\\d+)$"
    );
    for (var i = 1; i <= comp.numLayers; i++) {
        var m = comp.layer(i).name.match(re);
        if (m) { var n = parseInt(m[1],10); if (n > max) max = n; }
    }
    return max;
}

function getComp() {
    var c = app.project.activeItem;
    if (!(c instanceof CompItem)) {
        alert("コンポジションをアクティブにしてください。");
        return null;
    }
    return c;
}

function getSelected(comp) {
    var s = comp.selectedLayers;
    if (s.length === 0) { alert("レイヤーを選択してください。"); return null; }
    return s;
}

// ─────────────────────────────────────────────
//  ウィンドウ構築
// ─────────────────────────────────────────────

var win = new Window("palette", "CML Layer Renamer", undefined, {resizeable:true});
win.orientation   = "column";
win.alignChildren = ["fill","top"];
win.spacing       = 5;
win.margins       = [8,8,8,8];
win.preferredSize = [220, -1];

// ─── Sequence ────────────────────────────────
var seqPnl = win.add("panel", undefined, "Sequence");
seqPnl.alignChildren = ["fill","top"];
seqPnl.margins = [6,12,6,6];
seqPnl.spacing = 3;

var seqButtons = {};

// 2列グリッドで縦に並べる
for (var si = 0; si < SEQ_LIST.length; si += 2) {
    var sg = seqPnl.add("group");
    sg.spacing = 3; sg.margins = 0;
    for (var sj = si; sj < si + 2 && sj < SEQ_LIST.length; sj++) {
        var sb = sg.add("button", undefined, SEQ_LIST[sj]);
        sb.preferredSize = [93, 21];
        sb._key = SEQ_LIST[sj];
        seqButtons[SEQ_LIST[sj]] = sb;
    }
}

var seqCustGrp = seqPnl.add("group");
seqCustGrp.spacing = 4;
seqCustGrp.add("statictext", undefined, "custom:");
var seqCustEdit = seqCustGrp.add("edittext", undefined, "");
seqCustEdit.preferredSize = [120, 21];
seqCustEdit.helpTip = "ボタンにないシーケンスを直接入力";

// ─── Use Code ────────────────────────────────
var codePnl = win.add("panel", undefined, "Use Code");
codePnl.alignChildren = ["fill","top"];
codePnl.margins = [6,12,6,6];
codePnl.spacing = 3;

var codeButtons = {};
var codeGrpA = codePnl.add("group"); codeGrpA.spacing = 3; codeGrpA.margins = 0;
var codeGrpB = codePnl.add("group"); codeGrpB.spacing = 3; codeGrpB.margins = 0;
for (var ki = 0; ki < CODES.length; ki++) {
    var cgrp = ki < 3 ? codeGrpA : codeGrpB;
    var cb   = cgrp.add("button", undefined, CODES[ki]);
    cb.preferredSize = [62, 22];
    cb._key = CODES[ki];
    codeButtons[CODES[ki]] = cb;
}

// ─── Layer Name ──────────────────────────────
var namePnl = win.add("panel", undefined, "Layer Name");
namePnl.alignChildren = ["fill","top"];
namePnl.margins = [6,12,6,6];
namePnl.spacing = 3;

// タグ一覧（ListBox）
var tagBox = namePnl.add("listbox", [0,0,204,108], [], {multiselect:false});
tagBox.helpTip = "クリックで選択、もう一度クリックで解除";

// タグ追加行
var tagAddGrp = namePnl.add("group");
tagAddGrp.spacing = 3; tagAddGrp.margins = 0;
var tagAddEdit = tagAddGrp.add("edittext", undefined, "");
tagAddEdit.preferredSize  = [130, 21];
tagAddEdit.helpTip = "追加するタグ名（Enterでも追加）";
var tagAddBtn = tagAddGrp.add("button", undefined, "+ 追加");
tagAddBtn.preferredSize = [54, 21];

// タグ操作ボタン行
var tagOpGrp = namePnl.add("group");
tagOpGrp.spacing = 3; tagOpGrp.margins = 0;
var tagDelBtn = tagOpGrp.add("button", undefined, "選択削除");
tagDelBtn.preferredSize = [98, 21];
var tagRstBtn = tagOpGrp.add("button", undefined, "デフォルトに戻す");
tagRstBtn.preferredSize = [98, 21];

// カスタム入力
var nameGrp = namePnl.add("group");
nameGrp.spacing = 4; nameGrp.margins = 0;
nameGrp.add("statictext", undefined, "名前:");
var nameEdit = nameGrp.add("edittext", undefined, "");
nameEdit.preferredSize = [155, 21];
nameEdit.helpTip = "空欄=元のレイヤー名 / [layer]=元の名前を埋め込み";

var nameHint = namePnl.add("statictext", undefined, "空欄=元の名前 / [layer]=元の名前を埋め込み");
nameHint.preferredSize = [-1, 16];

// ─── Serial No. ──────────────────────────────
var serialPnl = win.add("panel", undefined, "Serial No.");
serialPnl.alignChildren = ["fill","top"];
serialPnl.margins = [6,12,6,6];
serialPnl.spacing = 3;

var serialCheck = serialPnl.add("checkbox", undefined, "通番を付ける");
serialCheck.value = true;

var serialGrp = serialPnl.add("group");
serialGrp.spacing = 4;
serialGrp.add("statictext", undefined, "開始:");
var serialEdit = serialGrp.add("edittext", undefined, "1");
serialEdit.preferredSize = [44, 21];
serialGrp.add("statictext", undefined, "※重複時は自動で続き番号");

// ─── Rename ──────────────────────────────────
var renameBtn = win.add("button", undefined, "▶  Rename");
renameBtn.preferredSize = [-1, 28];

// ─── Classic Edit ────────────────────────────
var classicPnl = win.add("panel", undefined, "Classic Edit");
classicPnl.alignChildren = ["fill","top"];
classicPnl.margins = [6,12,6,6];
classicPnl.spacing = 3;

var cReplGrp1 = classicPnl.add("group"); cReplGrp1.spacing = 4;
cReplGrp1.add("statictext", undefined, "検索:"); 
var cReplBefore = cReplGrp1.add("edittext", undefined, "");
cReplBefore.preferredSize = [148, 21];

var cReplGrp2 = classicPnl.add("group"); cReplGrp2.spacing = 4;
cReplGrp2.add("statictext", undefined, "置換:");
var cReplAfter = cReplGrp2.add("edittext", undefined, "");
cReplAfter.preferredSize = [148, 21];

var cAddGrp1 = classicPnl.add("group"); cAddGrp1.spacing = 4;
cAddGrp1.add("statictext", undefined, "文頭:");
var cAddPre = cAddGrp1.add("edittext", undefined, "");
cAddPre.preferredSize = [155, 21];

var cAddGrp2 = classicPnl.add("group"); cAddGrp2.spacing = 4;
cAddGrp2.add("statictext", undefined, "文末:");
var cAddSuf = cAddGrp2.add("edittext", undefined, "");
cAddSuf.preferredSize = [155, 21];

var cDelGrp = classicPnl.add("group"); cDelGrp.spacing = 6;
cDelGrp.add("statictext", undefined, "文頭削除:");
var cDelStart = cDelGrp.add("edittext", undefined, "0");
cDelStart.preferredSize = [36, 21];
cDelGrp.add("statictext", undefined, "文末削除:");
var cDelEnd = cDelGrp.add("edittext", undefined, "0");
cDelEnd.preferredSize = [36, 21];

var classicBtn = classicPnl.add("button", undefined, "▶  Classic Rename");
classicBtn.preferredSize = [-1, 26];

// ─────────────────────────────────────────────
//  状態
// ─────────────────────────────────────────────

var data       = loadData();
var selSeqKey  = "2A";
var selCodeKey = "FX";
var prevTagIdx = -1;   // 再クリック解除のための前回選択インデックス

// ─────────────────────────────────────────────
//  UI 状態更新
// ─────────────────────────────────────────────

function highlightSeq(key) {
    selSeqKey = key;
    for (var k in seqButtons)
        seqButtons[k].text = (k === key) ? "\u25b8 " + k : k;
    seqCustEdit.text = "";
}

function highlightCode(key) {
    selCodeKey = key;
    for (var k in codeButtons)
        codeButtons[k].text = (k === key) ? "\u25b8 " + k : k;
    refreshTagBox();
}

function refreshTagBox() {
    tagBox.removeAll();
    var arr = data.tags[selCodeKey] || [];
    for (var i = 0; i < arr.length; i++) tagBox.add("item", arr[i]);
    prevTagIdx = -1;
    nameEdit.text = "";
}

// ─────────────────────────────────────────────
//  イベント：シーケンス
// ─────────────────────────────────────────────

for (var si2 = 0; si2 < SEQ_LIST.length; si2++) {
    (function(key){
        seqButtons[key].onClick = function() { highlightSeq(key); };
    })(SEQ_LIST[si2]);
}

// ─────────────────────────────────────────────
//  イベント：用途コード
// ─────────────────────────────────────────────

for (var ki2 = 0; ki2 < CODES.length; ki2++) {
    (function(key){
        codeButtons[key].onClick = function() { highlightCode(key); };
    })(CODES[ki2]);
}

// ─────────────────────────────────────────────
//  イベント：タグリスト（再クリックで解除）
// ─────────────────────────────────────────────

tagBox.onChange = function() {
    if (tagBox.selection === null) return;
    var idx = tagBox.selection.index;
    if (idx === prevTagIdx) {
        // 同じ行 → 解除
        tagBox.selection = null;
        prevTagIdx = -1;
        nameEdit.text = "";
    } else {
        prevTagIdx = idx;
        nameEdit.text = tagBox.selection.text;
    }
};

// ─────────────────────────────────────────────
//  イベント：タグ追加（ボタン & Enter）
// ─────────────────────────────────────────────

function doAddTag() {
    var v = tagAddEdit.text.replace(/\s+/g,"").toLowerCase();
    // [layer] はブラケットごと保持
    if (v === "") return;
    if (!data.tags[selCodeKey]) data.tags[selCodeKey] = [];
    var arr = data.tags[selCodeKey];
    for (var i = 0; i < arr.length; i++) { if (arr[i] === v) { tagAddEdit.text=""; return; } }
    arr.push(v);
    saveData(data);
    tagAddEdit.text = "";
    refreshTagBox();
}

tagAddBtn.onClick = doAddTag;

// ExtendScriptのEditTextはonEnterKeyが使えないのでonChangeで代替
tagAddEdit.onChanging = function() {
    // 何もしない（リアルタイム変換は不要）
};

// ─────────────────────────────────────────────
//  イベント：タグ削除
// ─────────────────────────────────────────────

tagDelBtn.onClick = function() {
    if (tagBox.selection === null) { alert("削除するタグを選択してください。"); return; }
    var name = tagBox.selection.text;
    var arr  = data.tags[selCodeKey];
    var next = [];
    for (var i = 0; i < arr.length; i++) if (arr[i] !== name) next.push(arr[i]);
    data.tags[selCodeKey] = next;
    saveData(data);
    refreshTagBox();
};

// ─────────────────────────────────────────────
//  イベント：デフォルトに戻す
// ─────────────────────────────────────────────

tagRstBtn.onClick = function() {
    if (!confirm("「" + selCodeKey + "」のタグをデフォルトに戻しますか？")) return;
    data.tags[selCodeKey] = DEFAULTS[selCodeKey].slice();
    saveData(data);
    refreshTagBox();
};

// ─────────────────────────────────────────────
//  構造化リネーム実行
// ─────────────────────────────────────────────

renameBtn.onClick = function() {
    var comp = getComp(); if (!comp) return;
    var layers = getSelected(comp); if (!layers) return;

    // シーケンス
    var seq = seqCustEdit.text.replace(/\s/g,"") || selSeqKey;

    // 通番
    var doSerial  = serialCheck.value;
    var serialNum = parseInt(serialEdit.text, 10) || 1;

    // 重複チェック（[layer]以外かつ固定名のとき）
    var rawName = nameEdit.text.replace(/^\s+|\s+$/g,"");
    var hasLayerToken = (rawName.indexOf("[layer]") !== -1) || rawName === "";
    if (doSerial && !hasLayerToken) {
        var parts0 = [];
        if (seq)        parts0.push(seq);
        if (selCodeKey) parts0.push(selCodeKey);
        parts0.push(rawName);
        var maxN = findMaxSerial(comp, parts0.join("_") + "_");
        if (maxN >= serialNum) serialNum = maxN + 1;
    }

    app.beginUndoGroup("CML_LayerRenamer");

    for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];

        // レイヤー名の決定
        var baseName;
        if (rawName === "") {
            // 空欄 → 元のレイヤー名そのまま
            baseName = layer.name;
        } else {
            // [layer] を元のレイヤー名で置換
            baseName = rawName.replace(/\[layer\]/g, layer.name);
        }

        // パーツ結合
        var parts = [];
        if (seq)        parts.push(seq);
        if (selCodeKey) parts.push(selCodeKey);
        parts.push(baseName);
        if (doSerial)   parts.push(zeroPad(serialNum, 3));

        layer.name = parts.join("_");
        serialNum++;
    }

    app.endUndoGroup();
};

// ─────────────────────────────────────────────
//  Classic Rename 実行
// ─────────────────────────────────────────────

classicBtn.onClick = function() {
    var comp = getComp(); if (!comp) return;
    var layers = getSelected(comp); if (!layers) return;

    var before   = cReplBefore.text;
    var after    = cReplAfter.text;
    var pre      = cAddPre.text;
    var suf      = cAddSuf.text;
    var delStart = parseInt(cDelStart.text, 10) || 0;
    var delEnd   = parseInt(cDelEnd.text,   10) || 0;

    app.beginUndoGroup("CML_LayerRenamer: classic");
    for (var i = 0; i < layers.length; i++) {
        var name = layers[i].name;
        if (delStart > 0 && delStart < name.length) name = name.slice(delStart);
        if (delEnd   > 0 && delEnd   < name.length) name = name.slice(0, -delEnd);
        if (before !== "") {
            try {
                var esc = before.replace(/[-\/\\^$*+?.()|[\]{}]/g,"\\$&");
                name = name.replace(new RegExp(esc,"g"), after);
            } catch(e) {}
        }
        name = pre + name + suf;
        layers[i].name = name;
    }
    app.endUndoGroup();
};

// ─────────────────────────────────────────────
//  初期化
// ─────────────────────────────────────────────

highlightSeq("2A");
highlightCode("FX");

win.layout.layout(true);
win.center();
win.show();

})();
