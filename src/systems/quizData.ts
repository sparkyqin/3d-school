// 知识问答 —— 题库与初始难度
export const QUIZ_LEVEL = 1;

export const quizBank = {
  math: [
    // diff 1：20 以内加减法（6-7 岁）
    { q: '3 + 4 = ?', opts: ['6', '7', '8'], ans: 1, diff: 1, speak: '3 加 4 等于多少？' },
    { q: '9 - 5 = ?', opts: ['3', '4', '5'], ans: 1, diff: 1, speak: '9 减 5 等于多少？' },
    { q: '2 + 8 = ?', opts: ['10', '9', '11'], ans: 0, diff: 1, speak: '2 加 8 等于多少？' },
    { q: '7 + 6 = ?', opts: ['12', '14', '13'], ans: 2, diff: 1, speak: '7 加 6 等于多少？' },
    { q: '15 - 7 = ?', opts: ['8', '7', '9'], ans: 0, diff: 1, speak: '15 减 7 等于多少？' },
    { q: '比大小：8 ○ 5', opts: ['>', '<', '='], ans: 0, diff: 1, speak: '8 和 5 比大小，填大于、小于还是等于？' },
    { q: '10 - 3 = ?', opts: ['6', '7', '8'], ans: 1, diff: 1, speak: '10 减 3 等于多少？' },
    { q: '4 + 9 = ?', opts: ['13', '12', '14'], ans: 0, diff: 1, speak: '4 加 9 等于多少？' },
    { q: '6 + 6 = ?', opts: ['11', '13', '12'], ans: 2, diff: 1, speak: '6 加 6 等于多少？' },
    { q: '12 - 6 = ?', opts: ['5', '6', '7'], ans: 1, diff: 1, speak: '12 减 6 等于多少？' },
    // diff 2：100 以内进退位
    { q: '27 + 15 = ?', opts: ['42', '41', '43'], ans: 0, diff: 2, speak: '27 加 15 等于多少？' },
    { q: '64 - 28 = ?', opts: ['36', '35', '38'], ans: 0, diff: 2, speak: '64 减 28 等于多少？' },
    { q: '8 × 3 = ?', opts: ['21', '24', '18'], ans: 1, diff: 2, speak: '8 乘以 3 等于多少？' },
    // diff 3：两位数混合、乘法
    { q: '56 + 39 = ?', opts: ['95', '94', '96'], ans: 0, diff: 3, speak: '56 加 39 等于多少？' },
    { q: '7 × 9 = ?', opts: ['63', '56', '72'], ans: 0, diff: 3, speak: '7 乘以 9 等于多少？' },
    { q: '90 - 47 = ?', opts: ['43', '42', '45'], ans: 0, diff: 3, speak: '90 减 47 等于多少？' },
  ],
  chinese: [
    // diff 1：认字 / 字义 / 反义词（6-7 岁）
    { q: '哪个字读 hé（河）？', opts: ['河', '海', '湖'], ans: 0, diff: 1, speak: '哪个字读河？' },
    { q: '「日」的意思是什么？', opts: ['太阳', '月亮', '星星'], ans: 0, diff: 1, speak: '日的意思是什么？选太阳、月亮还是星星。' },
    { q: '「小」的反义词是？', opts: ['大', '多', '长'], ans: 0, diff: 1, speak: '小的反义词是什么？' },
    { q: '哪个字读 mù（木）？', opts: ['木', '本', '术'], ans: 0, diff: 1, speak: '哪个字读木？' },
    { q: '「上」的反义词是？', opts: ['里', '下', '左'], ans: 1, diff: 1, speak: '上的反义词是什么？' },
    { q: '哪个是「花」？', opts: ['草', '花', '苗'], ans: 1, diff: 1, speak: '哪个字是花？' },
    { q: '「人」字有几笔？', opts: ['2', '3', '4'], ans: 0, diff: 1, speak: '人字有几笔？' },
    { q: '哪个字读 mén（门）？', opts: ['问', '门', '间'], ans: 1, diff: 1, speak: '哪个字读门？' },
    { q: '「开」的反义词是？', opts: ['关', '合', '闭'], ans: 0, diff: 1, speak: '开的反义词是什么？' },
    { q: '「大」字有几笔？', opts: ['2', '3', '4'], ans: 1, diff: 1, speak: '大字有几笔？' },
    // diff 2：偏旁 / 简单组字
    { q: '和「水」有关的是哪个字？', opts: ['河', '山', '火'], ans: 0, diff: 2, speak: '和水有关的是哪个字？' },
    { q: '「一」加「口」是什么字？', opts: ['日', '中', '田'], ans: 2, diff: 2, speak: '一加口是什么字？' },
    { q: '「明」字和什么有关？', opts: ['太阳和月亮', '星星', '风'], ans: 0, diff: 2, speak: '明字和什么有关？' },
    // diff 3：组字进阶
    { q: '「人」加「人」是什么字？', opts: ['从', '众', '个'], ans: 0, diff: 3, speak: '人加人是什么字？' },
    { q: '「木」加「木」是什么字？', opts: ['林', '森', '棵'], ans: 0, diff: 3, speak: '木加木是什么字？' },
  ],
  english: [
    // diff 1：常见单词（6-7 岁）
    { q: '苹果的英文是？', opts: ['apple', 'banana', 'cat'], ans: 0, diff: 1, speak: '苹果的英文是什么？apple、banana 还是 cat。' },
    { q: '小猫的英文是？', opts: ['dog', 'pig', 'cat'], ans: 2, diff: 1, speak: '小猫的英文是什么？' },
    { q: 'dog 是什么意思？', opts: ['狗', '猫', '鸟'], ans: 0, diff: 1, speak: 'dog 是什么意思？' },
    { q: '香蕉的英文是？', opts: ['apple', 'banana', 'orange'], ans: 1, diff: 1, speak: '香蕉的英文是什么？' },
    { q: 'blue 是什么颜色？', opts: ['红色', '蓝色', '绿色'], ans: 1, diff: 1, speak: 'blue 是什么颜色？' },
    { q: '鸟的英文是？', opts: ['bird', 'fish', 'bear'], ans: 0, diff: 1, speak: '鸟的英文是什么？' },
    { q: 'eye 是什么？', opts: ['鼻子', '眼睛', '耳朵'], ans: 1, diff: 1, speak: 'eye 是什么？' },
    { q: '鱼的英文是？', opts: ['fish', 'frog', 'fox'], ans: 0, diff: 1, speak: '鱼的英文是什么？' },
    { q: 'hello 是什么意思？', opts: ['再见', '你好', '谢谢'], ans: 1, diff: 1, speak: 'hello 是什么意思？' },
    { q: '红色用英文怎么说？', opts: ['red', 'green', 'black'], ans: 0, diff: 1, speak: '红色用英文怎么说？' },
    // diff 2：更多单词
    { q: '熊猫的英文是？', opts: ['panda', 'koala', 'tiger'], ans: 0, diff: 2, speak: '熊猫的英文是什么？' },
    { q: 'school 是什么意思？', opts: ['家', '学校', '公园'], ans: 1, diff: 2, speak: 'school 是什么意思？' },
    { q: '鸭子的英文是？', opts: ['duck', 'chick', 'goose'], ans: 0, diff: 2, speak: '鸭子的英文是什么？' },
    // diff 3：短语
    { q: 'Good morning 是什么意思？', opts: ['晚上好', '早上好', '再见'], ans: 1, diff: 3, speak: 'Good morning 是什么意思？' },
    { q: 'Thank you 是什么意思？', opts: ['对不起', '谢谢你', '没关系'], ans: 1, diff: 3, speak: 'Thank you 是什么意思？' },
  ],
};
