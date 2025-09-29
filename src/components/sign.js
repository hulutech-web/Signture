// src/utils/sign.js
/** 坐标点类（含是否为贝塞尔控制点标记） */
export class Point {
    x;
    y;
    isControl; // 是否是贝塞尔曲线的控制点
    lineWidth; // 该点对应的线条宽度（仅用于末端渐变）

    constructor(x, y, isControl = false) {
        this.x = x;
        this.y = y;
        this.isControl = isControl;
    }
}

/** 线条类（含所有点和末端渐变参数） */
export class Line {
    points; // 线条的所有点（含控制点）
    lineWidth; // 线条基础宽度
    changeWidthCount; // 末端宽度渐变的点数

    constructor(lineWidth) {
        this.points = [];
        this.lineWidth = lineWidth;
        this.changeWidthCount = 0;
    }
}

/** 核心配置默认值（可在组件内覆盖） */
export const defaultConfig = {
    lineWidth: 8, // 基础线条宽度
    minLineW: 2.5, // 线条最小宽度（收笔时）
    k: 0.5, // 贝塞尔控制点偏移系数（越小越贴近原始路径）
    precision: 10, // 贝塞尔曲线生成精度（点数越多越平滑）
    strokeColor: 'rgba(0,0,0,1)', // 线条颜色
    ellipseSize: { rx: 6, ry: 3, angle: Math.PI / 4 }, // 起点椭圆参数
};

// -------------------------- 工具方法 --------------------------
/** 计算两点间距离 */
export const z_distance = (p1, p2) => {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    return Math.sqrt(dx * dx + dy * dy);
};

/** 保留2位小数 */
export const toDecimal = (num) => {
    return Math.round(num * 100) / 100;
};

/** 贝塞尔曲线计算（生成平滑路径点） */
export const BezierCalculate = (poss, precision) => {
    const dimersion = 2;
    const number = poss.length;
    if (number < 2 || dimersion < 2) return [];

    const result = [];
    const mi = [1, 1];
    for (let i = 3; i <= number; i++) {
        const t = [...mi];
        mi.length = 0;
        mi[0] = 1;
        mi[i - 1] = 1;
        for (let j = 0; j < i - 2; j++) {
            mi[j + 1] = t[j] + t[j + 1];
        }
    }

    for (let i = 0; i < precision; i++) {
        const t = i / precision;
        const p = new Point(0, 0);
        for (let j = 0; j < dimersion; j++) {
            let temp = 0;
            for (let k = 0; k < number; k++) {
                const coord = j === 0 ? poss[k].x : poss[k].y;
                temp += Math.pow(1 - t, number - k - 1) * coord * Math.pow(t, k) * mi[k];
            }
            j === 0 ? (p.x = toDecimal(temp)) : (p.y = toDecimal(temp));
        }
        result.push(p);
    }
    return result;
};

/** 数组深克隆 */
export const cloneArray = (arr) => {
    return JSON.parse(JSON.stringify(arr));
};

// -------------------------- 核心绘制逻辑 --------------------------
export const draw = (ctx, canvas, state, config, isUp = false) => {
    if (!ctx || !canvas) return;

    // 1. 清除画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = config.strokeColor;
    ctx.fillStyle = config.strokeColor;

    // 2. 绘制已完成的线条
    state.pointLines.forEach((line) => {
        const points = line.points;
        if (points.length === 0) return;

        // 绘制起点椭圆
        ctx.beginPath();
        ctx.ellipse(
            points[0].x - 1.5,
            points[0].y,
            config.ellipseSize.rx,
            config.ellipseSize.ry,
            config.ellipseSize.angle,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // 绘制线条（贝塞尔+末端渐变）
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        let lastW = line.lineWidth;
        ctx.lineWidth = lastW;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        const minLineW = config.minLineW;
        let isChangeW = false;
        const changeWidthCount = line.changeWidthCount;

        for (let i = 1; i <= points.length; i++) {
            if (i === points.length) {
                ctx.stroke();
                break;
            }

            if (i > points.length - changeWidthCount) {
                if (!isChangeW) {
                    ctx.stroke();
                    isChangeW = true;
                    if (i > 1 && points[i - 1].isControl) continue;
                }

                const w = toDecimal((lastW - minLineW) / changeWidthCount * (points.length - i) + minLineW);
                points[i - 1].lineWidth = w;

                ctx.beginPath();
                ctx.lineWidth = w;
                ctx.moveTo(points[i - 1].x, points[i - 1].y);
                ctx.lineTo(points[i].x, points[i].y);
                ctx.stroke();
            } else {
                if (points[i].isControl && points[i + 1]) {
                    ctx.quadraticCurveTo(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y);
                } else if (i >= 1 && points[i - 1].isControl) {
                    continue;
                } else {
                    ctx.lineTo(points[i].x, points[i].y);
                }
            }
        }
    });

    // 3. 绘制当前线条
    const currentPoints = isUp ? state.currentLine.points : cloneArray(state.currentLine.points);
    if (currentPoints.length === 0) return;

    // 3.1 绘制起点椭圆
    ctx.beginPath();
    ctx.ellipse(
        currentPoints[0].x - 1.5,
        currentPoints[0].y,
        config.ellipseSize.rx,
        config.ellipseSize.ry,
        config.ellipseSize.angle,
        0,
        Math.PI * 2
    );
    ctx.fill();

    // 3.2 贝塞尔补点
    let count = 0;
    let insertCount = 0;
    let i = currentPoints.length - 1;
    let endPoint = currentPoints[i];
    let controlPoint = null;
    let startPoint = null;

    while (i >= 0) {
        if (currentPoints[i].isControl) {
            controlPoint = currentPoints[i];
            count++;
        } else {
            startPoint = currentPoints[i];
        }

        if (startPoint && controlPoint && endPoint) {
            const dis = z_distance(startPoint, controlPoint) + z_distance(controlPoint, endPoint);
            const insertPoints = BezierCalculate([startPoint, controlPoint, endPoint], Math.floor(dis / 6) + 1);
            insertPoints.shift();
            insertCount += insertPoints.length;

            const insertIndex = i;
            insertPoints.unshift(insertIndex, 1);
            Array.prototype.splice.apply(currentPoints, insertPoints);

            endPoint = startPoint;
            startPoint = null;
        }

        if (count >= 6) break;
        i--;
    }

    // 3.3 记录末端渐变点数
    const changeWidthCount = count + insertCount;
    if (isUp) {
        state.currentLine.changeWidthCount = changeWidthCount;
    }

    // 3.4 绘制当前线条
    ctx.beginPath();
    ctx.moveTo(currentPoints[0].x, currentPoints[0].y);
    let lastW = state.currentLine.lineWidth;
    ctx.lineWidth = lastW;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const minLineW = config.minLineW;
    let isChangeW = false;

    for (let i = 1; i <= currentPoints.length; i++) {
        if (i === currentPoints.length) {
            ctx.stroke();
            break;
        }

        if (i > currentPoints.length - changeWidthCount) {
            if (!isChangeW) {
                ctx.stroke();
                isChangeW = true;
                if (i > 1 && currentPoints[i - 1].isControl) continue;
            }

            const w = toDecimal((lastW - minLineW) / changeWidthCount * (currentPoints.length - i) + minLineW);
            currentPoints[i - 1].lineWidth = w;

            ctx.beginPath();
            ctx.lineWidth = w;
            ctx.moveTo(currentPoints[i - 1].x, currentPoints[i - 1].y);
            ctx.lineTo(currentPoints[i].x, currentPoints[i].y);
            ctx.stroke();
        } else {
            if (currentPoints[i].isControl && currentPoints[i + 1]) {
                ctx.quadraticCurveTo(currentPoints[i].x, currentPoints[i].y, currentPoints[i + 1].x, currentPoints[i + 1].y);
            } else if (i >= 1 && currentPoints[i - 1].isControl) {
                continue;
            } else {
                ctx.lineTo(currentPoints[i].x, currentPoints[i].y);
            }
        }
    }
};

// -------------------------- 事件处理工具 --------------------------
/** 获取Canvas相对坐标（兼容鼠标/触摸） */
export const getCanvasPoint = (e, canvas) => {
    if (!canvas) return new Point(0, 0);

    let clientX = 0, clientY = 0;
    if ('touches' in e && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else if ('clientX' in e) {
        clientX = e.clientX;
        clientY = e.clientY;
    }

    const rect = canvas.getBoundingClientRect();
    const x = toDecimal(clientX - rect.left);
    const y = toDecimal(clientY - rect.top);
    return new Point(x, y);
};

/** 按下事件处理 */
export const handlePointerDown = (e, canvas, state, config, drawFn, ctx) => {
    e.preventDefault();
    const p = getCanvasPoint(e, canvas);

    state.isDown = true;
    state.lastPoint = p;
    state.currentLine = new Line(config.lineWidth);
    state.currentLine.points.push(p);

    drawFn(ctx, canvas, state, config);
};

/** 移动事件处理 */
export const handlePointerMove = (e, canvas, state, config, drawFn, ctx) => {
    if (!state.isDown) return;
    e.preventDefault();
    const p = getCanvasPoint(e, canvas);

    // 过滤过近的点，优化性能
    const dis = z_distance(state.lastPoint, p);
    if (dis < 1) return;

    const controlX = toDecimal(state.lastPoint.x + (p.x - state.lastPoint.x) * config.k);
    const controlY = toDecimal(state.lastPoint.y + (p.y - state.lastPoint.y) * config.k);
    const controlPoint = new Point(controlX, controlY, true);

    state.currentLine.points.push(controlPoint);
    state.currentLine.points.push(p);
    state.lastPoint = p;

    drawFn(ctx, canvas, state, config);
};

/** 抬起/离开事件处理 */
export const handlePointerUp = (e, state, config, drawFn, ctx, canvas) => {
    if (!state.isDown) return;
    e.preventDefault();

    state.isDown = false;
    if (state.currentLine.points.length > 0) {
        state.pointLines.push(state.currentLine);
    }

    drawFn(ctx, canvas, state, config, true);
    state.currentLine = new Line(config.lineWidth);
};

/** 清除画布 */
export const clearCanvas = (canvas, ctx, state, config, setHasSignature, setTipText, setTipType) => {
    state.pointLines = [];
    state.currentLine = new Line(config.lineWidth);
    setHasSignature(false);
    setTipText('');
    setTipType('');
    if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
};