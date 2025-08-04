/**
 * 智能图片取色器主类
 * 提供图片上传、点击取色、自动提取色卡等功能
 */
class ColorExtractor {
    /**
     * 构造函数，初始化属性和事件监听器
     */
    constructor() {
        // 获取画布元素和2D绘图上下文
        this.canvas = document.getElementById('imageCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // 当前加载的图片对象
        this.currentImage = null;
        
        // 存储提取的颜色调色板
        this.colorPalette = [];
        
        // 优化参数
        this.SAMPLE_RATE = 10; // 采样率
        this.MIN_COLORS = 5;   // 最少颜色数
        this.MAX_COLORS = 16;  // 最多颜色数
        this.COLOR_THRESHOLD = 30; // 颜色相似度阈值
        
        // 初始化事件监听器
        this.initEventListeners();
    }

    /**
     * 初始化所有事件监听器
     */
    initEventListeners() {
        // 获取DOM元素
        const uploadArea = document.getElementById('uploadArea');
        const uploadBtn = document.getElementById('uploadBtn');
        const fileInput = document.getElementById('fileInput');
        const copyColorBtn = document.getElementById('copyColorBtn');
        const copyPaletteBtn = document.getElementById('copyPaletteBtn');

        // 点击上传按钮时触发文件选择
        uploadBtn.addEventListener('click', () => fileInput.click());
        
        // 文件选择改变时处理文件
        fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        
        // 拖拽上传相关事件
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            if (e.dataTransfer.files.length) {
                this.handleFileSelect({ target: { files: e.dataTransfer.files } });
            }
        });

        // 画布点击事件，用于取色
        this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        
        // 复制当前颜色按钮事件
        copyColorBtn.addEventListener('click', () => this.copyCurrentColor());
        
        // 复制所有色卡按钮事件
        copyPaletteBtn.addEventListener('click', () => this.copyPaletteColors());
    }

    /**
     * 处理文件选择事件
     * @param {Event} event - 文件选择事件对象
     */
    handleFileSelect(event) {
        // 获取选择的文件
        const file = event.target.files[0];
        
        // 检查文件是否为图片类型
        if (!file || !file.type.match('image.*')) {
            alert('请选择一个图片文件！');
            return;
        }

        // 使用FileReader读取图片文件
        const reader = new FileReader();
        reader.onload = (e) => {
            this.loadImage(e.target.result);
        };
        reader.readAsDataURL(file);
    }

    /**
     * 加载并显示图片
     * @param {string} src - 图片数据URL
     */
    loadImage(src) {
        const img = new Image();
        img.onload = () => {
            // 保存当前图片对象
            this.currentImage = img;
            
            // 设置画布尺寸并绘制图片
            this.setupCanvas();
            
            // 提取图片的主要颜色调色板
            this.extractColorPalette();
            
            // 显示图片区域和色卡区域
            document.getElementById('imageSection').style.display = 'block';
            document.getElementById('paletteSection').style.display = 'block';
        };
        img.src = src;
    }

    /**
     * 设置画布尺寸并绘制图片
     */
    setupCanvas() {
        // 设置最大宽度和高度限制
        const maxWidth = 800;
        const maxHeight = 600;
        
        // 获取原始图片尺寸
        let { width, height } = this.currentImage;
        
        // 按比例缩放图片以适应最大尺寸限制
        if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
        }
        
        if (height > maxHeight) {
            width = (width * maxHeight) / height;
            height = maxHeight;
        }
        
        // 设置画布尺寸并绘制图片
        this.canvas.width = width;
        this.canvas.height = height;
        this.ctx.drawImage(this.currentImage, 0, 0, width, height);
    }

    /**
     * 处理画布点击事件，获取点击位置的颜色
     * @param {Event} event - 鼠标点击事件对象
     */
    handleCanvasClick(event) {
        // 获取画布边界信息
        const rect = this.canvas.getBoundingClientRect();
        
        // 计算点击位置在画布中的坐标
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        // 获取点击位置的像素数据
        const pixel = this.ctx.getImageData(x, y, 1, 1).data;
        const [r, g, b] = pixel;
        
        // 将RGB颜色转换为HEX和HSL格式
        const hex = this.rgbToHex(r, g, b);
        const hsl = this.rgbToHsl(r, g, b);
        
        // 更新颜色显示区域
        this.updateColorDisplay(hex, `rgb(${r}, ${g}, ${b})`, `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)`);
    }

    /**
     * 将RGB颜色值转换为HEX格式
     * @param {number} r - 红色值 (0-255)
     * @param {number} g - 绿色值 (0-255)
     * @param {number} b - 蓝色值 (0-255)
     * @returns {string} HEX颜色值
     */
    rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(x => {
            const hex = x.toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }).join('');
    }

    /**
     * 将RGB颜色值转换为HSL格式
     * @param {number} r - 红色值 (0-255)
     * @param {number} g - 绿色值 (0-255)
     * @param {number} b - 蓝色值 (0-255)
     * @returns {Array} 包含H(0-360), S(0-100%), L(0-100%)的数组
     */
    rgbToHsl(r, g, b) {
        // 将RGB值标准化为0-1范围
        r /= 255;
        g /= 255;
        b /= 255;
        
        // 计算最大值、最小值和差值
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h, s, l = (max + min) / 2;

        // 计算色相(H)和饱和度(S)
        if (max === min) {
            h = s = 0;
        } else {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            
            // 根据最大分量计算色相
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }

        // 返回HSL值（H: 0-360, S: 0-100%, L: 0-100%）
        return [
            Math.round(h * 360),
            Math.round(s * 100),
            Math.round(l * 100)
        ];
    }

    /**
     * 更新颜色显示区域的内容
     * @param {string} hex - HEX颜色值
     * @param {string} rgb - RGB颜色值
     * @param {string} hsl - HSL颜色值
     */
    updateColorDisplay(hex, rgb, hsl) {
        // 更新颜色预览块背景色
        document.getElementById('colorPreview').style.backgroundColor = hex;
        
        // 更新各种颜色值显示
        document.getElementById('hexValue').textContent = hex;
        document.getElementById('rgbValue').textContent = rgb;
        document.getElementById('hslValue').textContent = hsl;
    }

    /**
     * 提取图片的主要颜色调色板
     */
    extractColorPalette() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = this.currentImage.width;
        canvas.height = this.currentImage.height;
        ctx.drawImage(this.currentImage, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // 使用K-means聚类算法提取主色调
        const colors = this.extractDominantColors(data);
        
        this.colorPalette = colors;
        this.displayColorPalette(colors);
    }

    /**
     * 提取主色调的核心算法
     */
    extractDominantColors(data) {
        // 1. 采样像素数据
        const sampledColors = this.sampleColors(data);
        
        // 2. 聚类分析
        const clusteredColors = this.clusterColors(sampledColors);
        
        // 3. 根据图像复杂度动态确定颜色数量
        const colorCount = this.determineColorCount(clusteredColors);
        
        // 4. 按重要性排序并返回指定数量的颜色
        return this.sortAndLimitColors(clusteredColors, colorCount);
    }

    /**
     * 采样颜色数据
     */
    sampleColors(data) {
        const colors = [];
        const step = this.SAMPLE_RATE * 4; // 每隔SAMPLE_RATE个像素采样
        
        for (let i = 0; i < data.length; i += step) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const a = data[i + 3];
            
            // 忽略透明度太低的像素
            if (a > 128) {
                colors.push({ r, g, b, count: 1 });
            }
        }
        
        return colors;
    }

    /**
     * 颜色聚类算法
     */
    clusterColors(colors) {
        const clusters = [];
        
        colors.forEach(color => {
            let foundCluster = false;
            
            // 寻找相似颜色的簇
            for (let cluster of clusters) {
                if (this.colorDistance(color, cluster.center) < this.COLOR_THRESHOLD) {
                    // 更新簇中心
                    cluster.center.r = (cluster.center.r * cluster.count + color.r) / (cluster.count + 1);
                    cluster.center.g = (cluster.center.g * cluster.count + color.g) / (cluster.count + 1);
                    cluster.center.b = (cluster.center.b * cluster.count + color.b) / (cluster.count + 1);
                    cluster.count++;
                    foundCluster = true;
                    break;
                }
            }
            
            // 如果没有找到相似簇，创建新簇
            if (!foundCluster) {
                clusters.push({
                    center: { ...color },
                    count: 1,
                    hex: this.rgbToHex(color.r, color.g, color.b)
                });
            }
        });
        
        return clusters;
    }

    /**
     * 计算颜色距离（感知距离）
     */
    colorDistance(color1, color2) {
        // 使用加权欧几里得距离
        const dr = color1.r - color2.r;
        const dg = color1.g - color2.g;
        const db = color1.b - color2.b;
        
        // 加权欧几里得距离
        return Math.sqrt(0.3 * dr * dr + 0.59 * dg * dg + 0.11 * db * db);
    }

    /**
     * 根据图像复杂度确定颜色数量
     */
    determineColorCount(clusters) {
        // 计算颜色分布的熵值来衡量复杂度
        const totalPixels = clusters.reduce((sum, cluster) => sum + cluster.count, 0);
        let entropy = 0;
        
        clusters.forEach(cluster => {
            const probability = cluster.count / totalPixels;
            if (probability > 0) {
                entropy -= probability * Math.log2(probability);
            }
        });
        
        // 根据熵值动态调整颜色数量
        const normalizedEntropy = entropy / Math.log2(clusters.length);
        let colorCount = Math.round(this.MIN_COLORS + normalizedEntropy * (this.MAX_COLORS - this.MIN_COLORS));
        
        // 确保在合理范围内
        return Math.max(this.MIN_COLORS, Math.min(this.MAX_COLORS, colorCount, clusters.length));
    }

    /**
     * 排序并限制颜色数量
     */
    sortAndLimitColors(clusters, limit) {
        // 按照出现频率排序
        clusters.sort((a, b) => b.count - a.count);
        
        // 取前limit个颜色
        return clusters.slice(0, limit).map(cluster => ({
            hex: this.rgbToHex(Math.round(cluster.center.r), Math.round(cluster.center.g), Math.round(cluster.center.b)),
            rgb: {
                r: Math.round(cluster.center.r),
                g: Math.round(cluster.center.g),
                b: Math.round(cluster.center.b)
            },
            count: cluster.count
        }));
    }

    /**
     * 显示颜色调色板
     * @param {Array} colors - 颜色数组（HEX格式）
     */
    displayColorPalette(colors) {
        // 获取色卡容器并清空内容
        const container = document.getElementById('paletteContainer');
        container.innerHTML = '';

        // 为每个颜色创建色卡元素
        colors.forEach(colorObj => {
            const { hex, rgb } = colorObj;
            const hsl = this.rgbToHsl(rgb.r, rgb.g, rgb.b);
            
            // 创建色卡元素
            const card = document.createElement('div');
            card.className = 'color-card';
            card.innerHTML = `
                <div class="color-swatch" style="background-color: ${hex};"></div>
                <div class="color-info-text">
                    ${hex}<br>
                    RGB(${rgb.r}, ${rgb.g}, ${rgb.b})
                </div>
            `;
            
            // 为色卡添加点击事件，点击时更新当前颜色显示
            card.addEventListener('click', () => {
                this.updateColorDisplay(hex, `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`, `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)`);
            });
            
            // 将色卡添加到容器中
            container.appendChild(card);
        });
    }

    /**
     * 将HEX颜色值转换为RGB对象
     * @param {string} hex - HEX颜色值
     * @returns {Object|null} 包含r,g,b属性的对象或null（如果格式无效）
     */
    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    /**
     * 复制当前显示的颜色值到剪贴板
     */
    copyCurrentColor() {
        // 获取当前HEX颜色值
        const hex = document.getElementById('hexValue').textContent;
        this.copyToClipboard(hex);
    }

    /**
     * 复制所有色卡颜色到剪贴板
     */
    copyPaletteColors() {
        // 将所有颜色值连接成字符串
        const colors = this.colorPalette.map(color => color.hex).join('\n');
        this.copyToClipboard(colors);
    }

    /**
     * 复制文本到剪贴板
     * @param {string} text - 要复制的文本
     */
    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            // 复制成功时显示通知
            this.showNotification();
        }).catch(err => {
            // 复制失败时在控制台输出错误并提示用户
            console.error('复制失败:', err);
            alert('复制失败，请手动复制');
        });
    }

    /**
     * 显示复制成功的通知
     */
    showNotification() {
        const notification = document.getElementById('notification');
        notification.classList.add('show');
        setTimeout(() => {
            notification.classList.remove('show');
        }, 2000);
    }
}

// 页面加载完成后初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new ColorExtractor();
});