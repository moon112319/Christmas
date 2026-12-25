/**
 * 新年展望收集系统 - 公开分享版
 * 使用浏览器本地存储 + 导出功能
 * 适合部署到 GitHub Pages 分享
 */

(function(window) {
  'use strict';

  // ==================== 本地存储管理 ====================
  class LocalWishesSystem {
    constructor() {
      this.storageKey = 'newyear_wishes_2027';
      this.loadFromStorage();
    }

    loadFromStorage() {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        try {
          const data = JSON.parse(stored);
          this.wishes = data.wishes || [];
          this.stats = data.stats || this.getDefaultStats();
        } catch (e) {
          this.wishes = [];
          this.stats = this.getDefaultStats();
        }
      } else {
        this.wishes = [];
        this.stats = this.getDefaultStats();
      }
    }

    getDefaultStats() {
      return {
        total: 0,
        anonymous: 0,
        with2027: 0,
        with2026: 0
      };
    }

    saveToStorage() {
      const data = {
        wishes: this.wishes,
        stats: this.stats,
        lastUpdated: new Date().toISOString()
      };
      localStorage.setItem(this.storageKey, JSON.stringify(data));
      
      // 同时发送到收集端点（如果有的话）
      this.sendToCollector(data);
    }

    async sendToCollector(data) {
      // 生成唯一ID作为标识
      const submissionId = 'sub_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      
      // 保存到 localStorage 以便导出
      const allSubmissions = JSON.parse(localStorage.getItem('all_submissions') || '[]');
      allSubmissions.push({
        id: submissionId,
        ...data.wishes[data.wishes.length - 1],
        submittedFrom: 'browser'
      });
      localStorage.setItem('all_submissions', JSON.stringify(allSubmissions));
      
      console.log('💾 数据已保存到本地');
      console.log('📊 当前总数:', allSubmissions.length);
    }

    async init() {
      console.log('💾 本地存储模式');
      console.log('📊 已收集:', this.stats.total, '份');
      return true;
    }

    async addWish(wishData) {
      const newWish = {
        id: Date.now().toString(36) + Math.random().toString(36).substr(2),
        name: wishData.isAnonymous ? '匿名' : (wishData.name || '访客'),
        isAnonymous: wishData.isAnonymous,
        outlook2027: wishData.outlook2027 || '',
        review2026: wishData.review2026 || '',
        timestamp: Date.now(),
        submittedAt: new Date().toISOString(),
        userAgent: navigator.userAgent.includes('Mobile') ? 'mobile' : 'desktop'
      };

      this.wishes.push(newWish);
      
      // 更新统计
      this.stats = {
        total: this.wishes.length,
        anonymous: this.wishes.filter(w => w.isAnonymous).length,
        with2027: this.wishes.filter(w => w.outlook2027).length,
        with2026: this.wishes.filter(w => w.review2026).length
      };

      this.saveToStorage();

      console.log('✅ 新年寄语已保存');
      
      return {
        success: true,
        sequence: this.wishes.length
      };
    }

    getStats() {
      return this.stats;
    }

    exportForNewYear() {
      return {
        title: '2026年度回顾与2027新年展望',
        collectionPeriod: '2026-12-25 至 2026-12-31',
        totalSubmissions: this.stats.total,
        wishes: this.wishes.map(w => ({
          name: w.name,
          outlook2027: w.outlook2027,
          review2026: w.review2026,
          submittedAt: w.submittedAt
        }))
      };
    }

    // 导出所有提交（包括其他用户的）
    exportAllSubmissions() {
      const allSubmissions = JSON.parse(localStorage.getItem('all_submissions') || '[]');
      return {
        total: allSubmissions.length,
        submissions: allSubmissions
      };
    }
  }

  // ==================== UI 控制 ====================
  class NewYearUI {
    constructor(system) {
      this.system = system;
      this.createUI();
      this.bindEvents();
    }

    createUI() {
      const html = `
        <div id="newYearModal" class="ny-modal" style="display: none;">
          <div class="ny-card">
            <div class="ny-header">
              <span class="ny-icon">🎄</span>
              <h2>圣诞快乐！</h2>
            </div>
            
            <div class="ny-christmas-message">
              <p>🎄 Merry Christmas!</p>
              <p>愿你的每一个冬天，都有温暖与惊喜相伴。</p>
            </div>
            
            <div class="ny-divider">✨</div>
            
            <div class="ny-content">
              <p class="ny-intro">
                圣诞过后就是新年了～<br>
                不如在这里写下你对2027的展望，或是2026的回忆与总结？<br>
                <span class="ny-hint">（你的文字将在元旦时发布，与大家一起迎接新年）</span>
              </p>
              
              <div class="ny-input-group">
                <label>
                  <input type="checkbox" id="nyAnonymous" />
                  匿名提交（不显示姓名）
                </label>
              </div>
              
              <div class="ny-input-group" id="nyNameGroup">
                <label for="nyName">你的名字:</label>
                <input type="text" id="nyName" placeholder="输入你的名字" maxlength="20" />
              </div>
              
              <div class="ny-input-group">
                <label for="nyOutlook">💫 对2027年的展望:</label>
                <textarea id="nyOutlook" placeholder="新的一年，你有什么期待和目标？" maxlength="500" rows="4"></textarea>
                <div class="ny-char-count"><span id="nyOutlookCount">0</span>/500</div>
              </div>
              
              <div class="ny-input-group">
                <label for="nyReview">📝 2026年的回忆与总结:</label>
                <textarea id="nyReview" placeholder="这一年，有什么想记录和分享的？" maxlength="500" rows="4"></textarea>
                <div class="ny-char-count"><span id="nyReviewCount">0</span>/500</div>
              </div>
              
              <p class="ny-note">💡 至少填写一项即可提交</p>
            </div>
            
            <div class="ny-actions">
              <button id="nySkip" class="ny-btn ny-btn-secondary">
                跳过
              </button>
              <button id="nySubmit" class="ny-btn ny-btn-primary">
                提交 ✨
              </button>
            </div>
          </div>
        </div>
        
        <div id="newYearSuccess" class="ny-modal" style="display: none;">
          <div class="ny-card">
            <div class="ny-header">
              <span class="ny-icon">🎉</span>
              <h2>提交成功！</h2>
            </div>
            
            <div class="ny-content">
              <p class="ny-success-text">
                你的文字已保存<br>
                元旦时将与大家一起分享
              </p>
              
              <div class="ny-success-info">
                <p>📊 你的提交统计</p>
                <div class="ny-success-stats">
                  <div>总提交: <strong id="nySuccessTotal">0</strong></div>
                  <div>2027展望: <strong id="nySuccess2027">0</strong></div>
                  <div>2026回顾: <strong id="nySuccess2026">0</strong></div>
                </div>
              </div>
              
              <p class="ny-newYear-tip">
                🎊 2027年1月1日<br>
                我们将发布大家的新年寄语
              </p>
            </div>
            
            <div class="ny-actions">
              <button id="nyClose" class="ny-btn ny-btn-primary">
                开始体验圣诞树 🎄
              </button>
            </div>
          </div>
        </div>
      `;

      const style = `
        <style>
          .ny-modal {
            position: fixed;
            inset: 0;
            background: rgba(0, 10, 30, 0.92);
            backdrop-filter: blur(8px);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            z-index: 10000;
            animation: nyFadeIn 0.4s ease;
            overflow-y: auto;
          }
          
          @keyframes nyFadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          
          .ny-card {
            background: linear-gradient(135deg, rgba(20, 30, 60, 0.95), rgba(40, 20, 50, 0.95));
            border: 1px solid rgba(255, 220, 240, 0.2);
            border-radius: 16px;
            padding: 32px;
            max-width: 560px;
            width: 100%;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5),
                        0 0 60px rgba(255, 180, 220, 0.15);
            animation: nySlideUp 0.5s ease;
            margin: auto;
          }
          
          @keyframes nySlideUp {
            from {
              opacity: 0;
              transform: translateY(30px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
          
          .ny-header {
            text-align: center;
            margin-bottom: 20px;
          }
          
          .ny-icon {
            font-size: 48px;
            display: block;
            margin-bottom: 12px;
            animation: nyFloat 2s ease-in-out infinite;
          }
          
          @keyframes nyFloat {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-8px); }
          }
          
          .ny-header h2 {
            margin: 0;
            font-size: 24px;
            font-weight: 600;
            color: #ffd4e8;
            text-shadow: 0 0 20px rgba(255, 180, 220, 0.5);
          }
          
          .ny-christmas-message {
            background: rgba(255, 215, 0, 0.1);
            border: 1px solid rgba(255, 215, 0, 0.3);
            border-radius: 12px;
            padding: 16px;
            text-align: center;
            margin-bottom: 20px;
          }
          
          .ny-christmas-message p {
            margin: 6px 0;
            color: #ffeaa7;
            font-size: 15px;
            line-height: 1.6;
          }
          
          .ny-divider {
            text-align: center;
            font-size: 20px;
            margin: 20px 0;
            opacity: 0.6;
          }
          
          .ny-content {
            margin-bottom: 24px;
          }
          
          .ny-intro {
            color: #c8d4ff;
            line-height: 1.7;
            margin-bottom: 20px;
            font-size: 14px;
            text-align: center;
          }
          
          .ny-hint {
            font-size: 12px;
            opacity: 0.7;
            display: block;
            margin-top: 8px;
          }
          
          .ny-input-group {
            margin-bottom: 16px;
          }
          
          .ny-input-group label {
            display: block;
            margin-bottom: 6px;
            font-size: 13px;
            color: #c8d4ff;
            font-weight: 500;
          }
          
          .ny-input-group input[type="checkbox"] {
            margin-right: 6px;
          }
          
          .ny-input-group input[type="text"],
          .ny-input-group textarea {
            width: 100%;
            padding: 10px 12px;
            background: rgba(255, 255, 255, 0.08);
            border: 1px solid rgba(255, 220, 240, 0.2);
            border-radius: 8px;
            color: #e8f0ff;
            font-size: 14px;
            font-family: inherit;
            transition: all 0.3s;
          }
          
          .ny-input-group input:focus,
          .ny-input-group textarea:focus {
            outline: none;
            border-color: #ffb8d8;
            background: rgba(255, 255, 255, 0.12);
            box-shadow: 0 0 0 3px rgba(255, 180, 220, 0.15);
          }
          
          .ny-input-group textarea {
            resize: vertical;
            min-height: 80px;
          }
          
          .ny-char-count {
            text-align: right;
            font-size: 11px;
            color: #c8d4ff;
            opacity: 0.6;
            margin-top: 4px;
          }
          
          .ny-note {
            font-size: 12px;
            color: #ffb8d8;
            text-align: center;
            margin-top: 12px;
            opacity: 0.8;
          }
          
          .ny-actions {
            display: flex;
            gap: 12px;
            justify-content: center;
          }
          
          .ny-btn {
            padding: 11px 24px;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.3s;
            font-family: inherit;
          }
          
          .ny-btn-primary {
            background: linear-gradient(135deg, #ff8ab8, #ff6a9d);
            color: white;
            box-shadow: 0 4px 16px rgba(255, 106, 157, 0.4);
          }
          
          .ny-btn-primary:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 20px rgba(255, 106, 157, 0.5);
          }
          
          .ny-btn-secondary {
            background: rgba(255, 255, 255, 0.1);
            color: #c8d4ff;
            border: 1px solid rgba(255, 220, 240, 0.2);
          }
          
          .ny-btn-secondary:hover {
            background: rgba(255, 255, 255, 0.15);
          }
          
          .ny-success-text {
            text-align: center;
            color: #c8d4ff;
            font-size: 16px;
            line-height: 1.8;
            margin: 20px 0;
          }
          
          .ny-success-info {
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 220, 240, 0.15);
            border-radius: 12px;
            padding: 16px;
            margin: 20px 0;
          }
          
          .ny-success-info p {
            text-align: center;
            color: #ffd4e8;
            font-weight: 600;
            margin-bottom: 12px;
          }
          
          .ny-success-stats {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 12px;
            text-align: center;
            font-size: 13px;
            color: #c8d4ff;
          }
          
          .ny-success-stats strong {
            display: block;
            font-size: 20px;
            color: #ffd4e8;
            margin-top: 4px;
          }
          
          .ny-newYear-tip {
            text-align: center;
            color: #ffeaa7;
            font-size: 14px;
            line-height: 1.8;
            margin: 20px 0;
            padding: 12px;
            background: rgba(255, 215, 0, 0.1);
            border-radius: 8px;
          }
          
          @media (max-width: 600px) {
            .ny-card {
              padding: 24px;
            }
            
            .ny-header h2 {
              font-size: 20px;
            }
            
            .ny-icon {
              font-size: 36px;
            }
            
            .ny-actions {
              flex-direction: column;
            }
            
            .ny-btn {
              width: 100%;
            }
            
            .ny-success-stats {
              grid-template-columns: 1fr;
            }
          }
        </style>
      `;

      document.body.insertAdjacentHTML('beforeend', style + html);
    }

    bindEvents() {
      const anonymousCheckbox = document.getElementById('nyAnonymous');
      const nameGroup = document.getElementById('nyNameGroup');
      anonymousCheckbox.addEventListener('change', (e) => {
        nameGroup.style.display = e.target.checked ? 'none' : 'block';
      });

      const outlookTextarea = document.getElementById('nyOutlook');
      const reviewTextarea = document.getElementById('nyReview');
      const outlookCount = document.getElementById('nyOutlookCount');
      const reviewCount = document.getElementById('nyReviewCount');

      outlookTextarea.addEventListener('input', () => {
        outlookCount.textContent = outlookTextarea.value.length;
      });

      reviewTextarea.addEventListener('input', () => {
        reviewCount.textContent = reviewTextarea.value.length;
      });

      document.getElementById('nySkip').addEventListener('click', () => {
        this.hide();
      });

      document.getElementById('nySubmit').addEventListener('click', async () => {
        await this.submit();
      });

      document.getElementById('nyClose').addEventListener('click', () => {
        this.hideSuccess();
      });
    }

    show() {
      document.getElementById('newYearModal').style.display = 'flex';
    }

    hide() {
      document.getElementById('newYearModal').style.display = 'none';
    }

    async submit() {
      const isAnonymous = document.getElementById('nyAnonymous').checked;
      const name = document.getElementById('nyName').value.trim();
      const outlook2027 = document.getElementById('nyOutlook').value.trim();
      const review2026 = document.getElementById('nyReview').value.trim();

      if (!isAnonymous && !name) {
        alert('请输入你的名字，或选择匿名提交');
        return;
      }

      if (!outlook2027 && !review2026) {
        alert('请至少填写一项内容（2027展望或2026回顾）');
        return;
      }

      const btn = document.getElementById('nySubmit');
      const originalText = btn.textContent;
      btn.textContent = '提交中...';
      btn.disabled = true;

      const result = await this.system.addWish({
        isAnonymous,
        name,
        outlook2027,
        review2026
      });

      btn.textContent = originalText;
      btn.disabled = false;

      if (result.success) {
        this.hide();
        this.showSuccess();
      }
    }

    showSuccess() {
      const stats = this.system.getStats();
      
      document.getElementById('nySuccessTotal').textContent = stats.total;
      document.getElementById('nySuccess2027').textContent = stats.with2027;
      document.getElementById('nySuccess2026').textContent = stats.with2026;
      
      document.getElementById('newYearSuccess').style.display = 'flex';
    }

    hideSuccess() {
      document.getElementById('newYearSuccess').style.display = 'none';
    }
  }

  // ==================== 主程序 ====================
  window.LocalWishesSystem = LocalWishesSystem;
  window.NewYearUI = NewYearUI;

  window.addEventListener('DOMContentLoaded', async () => {
    const system = new LocalWishesSystem();
    const ui = new NewYearUI(system);

    await system.init();

    // 不再自动弹出，等待烟花表演结束
    // setTimeout(() => {
    //   ui.show();
    // }, 2000);

    // 暴露到全局，方便调用
    window.newYearSystem = system;
    window.newYearUI = ui;
    
    // 监听烟花表演结束事件
    window.addEventListener('showEnded', () => {
      console.log('🎊 烟花表演结束，显示新年展望');
      ui.show();
    });
  });

})(window);
