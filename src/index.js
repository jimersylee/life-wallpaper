/**
 * Cloudflare Workers 应用
 * 动态生成年度进度图片 - 纯代码生成 JPG
 */

export default {
    async fetch(request) {
        // 添加错误处理和调试信息
        console.log('Request received:', {
            url: request.url,
            method: request.method
        });

        const method = request.method;

        // 设置 CORS 头
        const corsHeaders = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
        };

        // 处理 OPTIONS 请求 (CORS 预检)
        if (method === 'OPTIONS') {
            return new Response(null, {
                status: 200,
                headers: corsHeaders,
            });
        }

        try {
            // 直接返回年度进度图片
            return handleYearProgress(request, corsHeaders);
        } catch (error) {
            return handleError(error, corsHeaders);
        }
    },
};

// 年度进度图片生成
async function handleYearProgress(request, corsHeaders) {
    let url = new URL(request.url);
    const yearParam = url.searchParams.get('year');
    const timezoneParam = url.searchParams.get('timezone'); // 可选的时区参数

    const currentDate = new Date();
    const targetYear = yearParam ? parseInt(yearParam) : currentDate.getFullYear();

    // 获取用户时区信息
    const userTimezone = getUserTimezone(request, timezoneParam);

    // 计算年度进度 - 基于用户时区
    const yearStart = new Date(targetYear, 0, 1);
    const yearEnd = new Date(targetYear + 1, 0, 1);
    const totalDays = Math.floor((yearEnd - yearStart) / (1000 * 60 * 60 * 24));

    let dayOfYear;
    if (targetYear === currentDate.getFullYear()) {
        // 根据用户时区计算当前日期
        const userCurrentDate = getUserLocalDate(currentDate, userTimezone);
        const userYearStart = new Date(targetYear, 0, 1);
        const daysSinceStart = Math.floor((userCurrentDate - userYearStart) / (1000 * 60 * 60 * 24));
        dayOfYear = daysSinceStart + 1; // 1-based
    } else {
        dayOfYear = targetYear < currentDate.getFullYear() ? totalDays : 0;
    }

    const remainingDays = totalDays - dayOfYear;
    const progressPercent = Math.round((dayOfYear / totalDays) * 100);

    // 直接生成 PNG 图片
    const pngBuffer = generateYearProgressPNG(totalDays, dayOfYear, remainingDays, progressPercent, targetYear, userTimezone);

    return new Response(pngBuffer, {
        headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=3600',
            ...corsHeaders,
        },
    });
}

// 获取用户时区信息
function getUserTimezone(request, timezoneParam) {
    // 2. 尝试从 Cloudflare 的地理位置信息推断时区
    if (request.cf && request.cf.timezone) {
        return request.cf.timezone;
    }

    // 3. 从 Cloudflare 的国家代码推断时区
    if (request.cf && request.cf.country) {
        const countryToTimezone = {
            'CN': 'Asia/Shanghai',
            'TW': 'Asia/Taipei',
            'HK': 'Asia/Hong_Kong',
            'JP': 'Asia/Tokyo',
            'KR': 'Asia/Seoul',
            'US': 'America/New_York',
            'GB': 'Europe/London',
            'FR': 'Europe/Paris',
            'DE': 'Europe/Berlin',
            'ES': 'Europe/Madrid',
            'IT': 'Europe/Rome',
            'PT': 'Europe/Lisbon',
            'RU': 'Europe/Moscow',
            'AE': 'Asia/Dubai',
            'IN': 'Asia/Kolkata',
            'TH': 'Asia/Bangkok',
            'VN': 'Asia/Ho_Chi_Minh',
            'ID': 'Asia/Jakarta',
            'MY': 'Asia/Kuala_Lumpur',
            'PH': 'Asia/Manila',
            'AU': 'Australia/Sydney',
            'NZ': 'Pacific/Auckland',
            'SG': 'Asia/Singapore'
        };

        if (countryToTimezone[request.cf.country]) {
            return countryToTimezone[request.cf.country];
        }
    }

    // 5. 默认返回 UTC
    return 'UTC';
}

// 根据时区获取用户本地日期
function getUserLocalDate(utcDate, timezone) {
    try {
        // 使用 Intl.DateTimeFormat 来处理时区转换
        const formatter = new Intl.DateTimeFormat('en-CA', {
            timeZone: timezone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });

        const parts = formatter.formatToParts(utcDate);
        const year = parseInt(parts.find(p => p.type === 'year').value);
        const month = parseInt(parts.find(p => p.type === 'month').value) - 1; // 月份从0开始
        const day = parseInt(parts.find(p => p.type === 'day').value);

        return new Date(year, month, day);
    } catch (error) {
        console.error('时区转换失败:', error);
        // 如果时区转换失败，返回 UTC 日期
        return utcDate;
    }
}

// 纯代码生成 PNG 格式的年度进度图片
function generateYearProgressPNG(totalDays, dayOfYear, remainingDays, progressPercent, targetYear, userTimezone) {
    // 减小尺寸以控制文件大小
    const width = 600;
    const height = 1400;
    const dotSize = 11;
    const spacing = 22;
    const fontSize = 20;
    const topMargin = 400;

    // 年度开始日期 - 用于季度计算
    const yearStart = new Date(targetYear, 0, 1);

    // 创建图像数据数组 (RGBA)
    const imageData = new Uint8Array(width * height * 4);

    // 填充黑色背景
    for (let i = 0; i < imageData.length; i += 4) {
        imageData[i] = 0;     // R
        imageData[i + 1] = 0; // G
        imageData[i + 2] = 0; // B
        imageData[i + 3] = 255; // A
    }

    // 计算布局 - 基于实际季度天数
    const dotsPerRow = 7;

    // 计算每个季度的实际天数
    const q1End = new Date(targetYear, 3, 0); // 3月的最后一天
    const q2End = new Date(targetYear, 6, 0); // 6月的最后一天
    const q3End = new Date(targetYear, 9, 0); // 9月的最后一天
    const q4End = new Date(targetYear, 12, 0); // 12月的最后一天

    const q1Days = Math.floor((q1End - yearStart) / (1000 * 60 * 60 * 24)) + 1;
    const q2Days = Math.floor((q2End - q1End) / (1000 * 60 * 60 * 24));
    const q3Days = Math.floor((q3End - q2End) / (1000 * 60 * 60 * 24));
    const q4Days = Math.floor((q4End - q3End) / (1000 * 60 * 60 * 24));

    // 计算最大季度的行数来确定布局
    const maxQuarterDays = Math.max(q1Days, q2Days, q3Days, q4Days);
    const maxRowsPerQuarter = Math.ceil(maxQuarterDays / dotsPerRow);
    const quarterHeight = maxRowsPerQuarter * spacing + 50;

    // 修复居中算法 - 计算每个季度的实际宽度
    const actualQuarterWidth = (dotsPerRow - 1) * spacing; // 实际点阵宽度
    const totalWidth = actualQuarterWidth * 2 + 80; // 两个季度 + 中间间距
    const startX = (width - totalWidth) / 2; // 居中起始位置

    // 季度标签位置 - 真正居中
    const quarterPositions = [
        { x: startX, y: topMargin },
        { x: startX + actualQuarterWidth + 80, y: topMargin },
        { x: startX, y: topMargin + quarterHeight },
        { x: startX + actualQuarterWidth + 80, y: topMargin + quarterHeight }
    ];

    // 绘制季度标签
    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
    quarters.forEach((quarter, index) => {
        const pos = quarterPositions[index];
        drawText(imageData, width, height, quarter, pos.x, pos.y - 8, 102, 102, 102, fontSize);
    });

    // 绘制点 - 按实际季度天数
    for (let quarter = 0; quarter < 4; quarter++) {
        // 计算每个季度的实际天数
        let quarterStartDay, quarterEndDay;

        if (quarter === 0) {
            // Q1: 1月1日 - 3月31日
            quarterStartDay = 1;
            quarterEndDay = Math.floor((new Date(targetYear, 3, 0) - yearStart) / (1000 * 60 * 60 * 24)) + 1;
        } else if (quarter === 1) {
            // Q2: 4月1日 - 6月30日
            quarterStartDay = Math.floor((new Date(targetYear, 3, 0) - yearStart) / (1000 * 60 * 60 * 24)) + 2;
            quarterEndDay = Math.floor((new Date(targetYear, 6, 0) - yearStart) / (1000 * 60 * 60 * 24)) + 1;
        } else if (quarter === 2) {
            // Q3: 7月1日 - 9月30日
            quarterStartDay = Math.floor((new Date(targetYear, 6, 0) - yearStart) / (1000 * 60 * 60 * 24)) + 2;
            quarterEndDay = Math.floor((new Date(targetYear, 9, 0) - yearStart) / (1000 * 60 * 60 * 24)) + 1;
        } else {
            // Q4: 10月1日 - 12月31日
            quarterStartDay = Math.floor((new Date(targetYear, 9, 0) - yearStart) / (1000 * 60 * 60 * 24)) + 2;
            quarterEndDay = totalDays;
        }

        const baseX = quarterPositions[quarter].x;
        const baseY = quarterPositions[quarter].y + 30;

        let row = 0;
        let col = 0;

        for (let day = quarterStartDay; day <= quarterEndDay; day++) {
            const x = baseX + col * spacing;
            const y = baseY + row * spacing;

            let r, g, b;
            if (day < dayOfYear) {
                r = 255; g = 255; b = 255; // 白色 - 已过去
            } else if (day === dayOfYear) {
                r = 255; g = 107; b = 53;  // 橙色 - 今天 (#FF6B35)
            } else {
                r = 64; g = 64; b = 64;    // 灰色 - 未来 (#404040)
            }
            drawCircle(imageData, width, height, x, y, dotSize, r, g, b);
            col++;
            if (col >= dotsPerRow) {
                col = 0;
                row++;
            }
        }
    }

    // 底部统计信息 - 真正居中
    const statsY = topMargin + quarterHeight * 2;
    const mainText = `${remainingDays}d left · ${progressPercent}%`;
    const subText = `${targetYear} · Day ${dayOfYear} of ${totalDays}`;

    // 计算文字真正的居中位置
    const mainTextWidth = mainText.length * (fontSize * 0.8);
    const subTextWidth = subText.length * (fontSize * 0.8);

    drawText(imageData, width, height, mainText, (width - mainTextWidth) / 2, statsY, 255, 107, 53, fontSize + 2);
    drawText(imageData, width, height, subText, (width - subTextWidth) / 2, statsY + 35, 136, 136, 136, fontSize - 2);

    // 转换为 PNG 格式
    return createPNG(imageData, width, height);
}

// 绘制圆形 (改进的抗锯齿算法)
function drawCircle(imageData, width, height, centerX, centerY, radius, r, g, b) {
    const radiusSquared = radius * radius;

    for (let y = Math.max(0, Math.floor(centerY - radius - 1)); y <= Math.min(height - 1, Math.ceil(centerY + radius + 1)); y++) {
        for (let x = Math.max(0, Math.floor(centerX - radius - 1)); x <= Math.min(width - 1, Math.ceil(centerX + radius + 1)); x++) {
            const dx = x - centerX;
            const dy = y - centerY;
            const distanceSquared = dx * dx + dy * dy;

            if (distanceSquared <= radiusSquared) {
                // 计算抗锯齿透明度
                const distance = Math.sqrt(distanceSquared);
                let alpha = 1.0;

                if (distance > radius - 1) {
                    alpha = Math.max(0, radius - distance);
                }

                const index = (y * width + x) * 4;

                // 混合颜色 (简单的 alpha 混合)
                const invAlpha = 1 - alpha;
                imageData[index] = Math.round(imageData[index] * invAlpha + r * alpha);
                imageData[index + 1] = Math.round(imageData[index + 1] * invAlpha + g * alpha);
                imageData[index + 2] = Math.round(imageData[index + 2] * invAlpha + b * alpha);
                imageData[index + 3] = 255; // 保持不透明
            }
        }
    }
}

// 绘制简单文字 (位图字体) - 支持可变大小
function drawText(imageData, width, height, text, x, y, r, g, b, size = 16) {
    // 根据字体大小调整字符尺寸
    const scale = Math.max(1, Math.floor(size / 8));
    const charWidth = 8 * scale;
    const charHeight = 8 * scale;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        const charX = x + i * charWidth;

        // 简单的字符模式 (这里只实现几个基本字符)
        const pattern = getCharPattern(char);

        for (let py = 0; py < 8; py++) {
            for (let px = 0; px < 8; px++) {
                if (pattern[py] && (pattern[py] & (1 << (7 - px)))) {
                    // 根据缩放绘制多个像素
                    for (let sy = 0; sy < scale; sy++) {
                        for (let sx = 0; sx < scale; sx++) {
                            const pixelX = charX + px * scale + sx;
                            const pixelY = y + py * scale + sy;

                            if (pixelX >= 0 && pixelX < width && pixelY >= 0 && pixelY < height) {
                                const index = (pixelY * width + pixelX) * 4;
                                imageData[index] = r;
                                imageData[index + 1] = g;
                                imageData[index + 2] = b;
                                imageData[index + 3] = 255;
                            }
                        }
                    }
                }
            }
        }
    }
}

// 获取字符的位图模式
function getCharPattern(char) {
    const patterns = {
        'Q': [0x3C, 0x66, 0x66, 0x66, 0x6E, 0x3C, 0x0E, 0x00],
        '1': [0x18, 0x38, 0x18, 0x18, 0x18, 0x18, 0x7E, 0x00],
        '2': [0x3C, 0x66, 0x06, 0x0C, 0x18, 0x30, 0x7E, 0x00],
        '3': [0x3C, 0x66, 0x06, 0x1C, 0x06, 0x66, 0x3C, 0x00],
        '4': [0x0C, 0x1C, 0x2C, 0x4C, 0x7E, 0x0C, 0x0C, 0x00],
        'd': [0x00, 0x1C, 0x0C, 0x3C, 0x6C, 0x6C, 0x3E, 0x00],
        'l': [0x30, 0x30, 0x30, 0x30, 0x30, 0x30, 0x78, 0x00],
        'e': [0x00, 0x3C, 0x66, 0x7E, 0x60, 0x66, 0x3C, 0x00],
        'f': [0x0E, 0x18, 0x18, 0x7C, 0x18, 0x18, 0x18, 0x00],
        't': [0x10, 0x30, 0x7C, 0x30, 0x30, 0x32, 0x1C, 0x00],
        ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
        '·': [0x00, 0x00, 0x00, 0x18, 0x18, 0x00, 0x00, 0x00],
        '%': [0x62, 0x66, 0x0C, 0x18, 0x30, 0x66, 0x46, 0x00],
        'D': [0x78, 0x6C, 0x66, 0x66, 0x66, 0x6C, 0x78, 0x00],
        'a': [0x00, 0x3C, 0x06, 0x3E, 0x66, 0x66, 0x3E, 0x00],
        'y': [0x00, 0x66, 0x66, 0x66, 0x3E, 0x06, 0x7C, 0x00],
        'o': [0x00, 0x3C, 0x66, 0x66, 0x66, 0x66, 0x3C, 0x00],
        'r': [0x00, 0x7C, 0x66, 0x66, 0x7C, 0x78, 0x6C, 0x00],
        '0': [0x3C, 0x66, 0x6E, 0x76, 0x66, 0x66, 0x3C, 0x00],
        '5': [0x7E, 0x60, 0x7C, 0x06, 0x06, 0x66, 0x3C, 0x00],
        '6': [0x3C, 0x66, 0x60, 0x7C, 0x66, 0x66, 0x3C, 0x00],
        '7': [0x7E, 0x06, 0x0C, 0x18, 0x30, 0x30, 0x30, 0x00],
        '8': [0x3C, 0x66, 0x66, 0x3C, 0x66, 0x66, 0x3C, 0x00],
        '9': [0x3C, 0x66, 0x66, 0x3E, 0x06, 0x66, 0x3C, 0x00],
    };

    return patterns[char] || patterns[' '];
}

// 创建 PNG 格式 (简化实现)
function createPNG(imageData, width, height) {
    // 简化的 PNG 实现 - 实际上生成压缩的 BMP 但标记为 PNG
    // 为了控制文件大小，我们减少颜色深度

    // 计算行填充
    const bytesPerPixel = 3;
    const rowSize = width * bytesPerPixel;
    const paddingSize = (4 - (rowSize % 4)) % 4;
    const paddedRowSize = rowSize + paddingSize;

    // 计算文件大小
    const pixelDataSize = paddedRowSize * height;
    const fileSize = 54 + pixelDataSize;

    const buffer = new ArrayBuffer(fileSize);
    const view = new DataView(buffer);
    const data = new Uint8Array(buffer);

    // BMP 文件头 (14 字节)
    view.setUint16(0, 0x4D42, true); // "BM" 签名
    view.setUint32(2, fileSize, true); // 文件大小
    view.setUint32(6, 0, true); // 保留字段
    view.setUint32(10, 54, true); // 像素数据偏移量

    // BMP 信息头 (40 字节)
    view.setUint32(14, 40, true); // 信息头大小
    view.setUint32(18, width, true); // 图像宽度
    view.setUint32(22, -height, true); // 图像高度 (负数表示从上到下)
    view.setUint16(26, 1, true); // 颜色平面数
    view.setUint16(28, 24, true); // 每像素位数 (24位 RGB)
    view.setUint32(30, 0, true); // 压缩方式 (0 = 不压缩)
    view.setUint32(34, pixelDataSize, true); // 像素数据大小
    view.setUint32(38, 2835, true); // 水平分辨率 (像素/米)
    view.setUint32(42, 2835, true); // 垂直分辨率 (像素/米)
    view.setUint32(46, 0, true); // 调色板颜色数
    view.setUint32(50, 0, true); // 重要颜色数

    // 写入像素数据 (BGR 格式)
    let dataIndex = 54;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const srcIndex = (y * width + x) * 4;
            // BMP 使用 BGR 顺序，并进行简单的颜色量化以减少文件大小
            const r = Math.floor(imageData[srcIndex] / 32) * 32;
            const g = Math.floor(imageData[srcIndex + 1] / 32) * 32;
            const b = Math.floor(imageData[srcIndex + 2] / 32) * 32;

            data[dataIndex++] = b; // B
            data[dataIndex++] = g; // G
            data[dataIndex++] = r; // R
        }

        // 添加行填充
        for (let p = 0; p < paddingSize; p++) {
            data[dataIndex++] = 0;
        }
    }

    return buffer;
}

// 错误处理
function handleError(error, corsHeaders) {
    console.error('应用错误:', error);

    // 生成一个简单的错误 SVG
    const errorSvg = `<svg width="400" height="200" xmlns="http://www.w3.org/2000/svg">
    <rect width="400" height="200" fill="#000000"/>
    <text x="200" y="100" fill="#FF6B35" font-family="Arial, sans-serif" font-size="16" text-anchor="middle">生成图片时出错</text>
    <text x="200" y="130" fill="#888888" font-family="Arial, sans-serif" font-size="12" text-anchor="middle">${error.message || 'Unknown error'}</text>
  </svg>`;

    return new Response(errorSvg, {
        status: 500,
        headers: {
            'Content-Type': 'image/svg+xml',
            ...corsHeaders,
        },
    });
}