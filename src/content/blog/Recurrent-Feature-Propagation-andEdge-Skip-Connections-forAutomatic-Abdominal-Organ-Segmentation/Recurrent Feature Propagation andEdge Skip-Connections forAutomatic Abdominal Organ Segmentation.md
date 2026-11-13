---
publishDate: 2026-11-13
title: Edge Skip-Connections
tags:
  - 论文阅读
  - 医学图像分割
draft: false
comment: true
---
标题：Recurrent-Feature-Propagation-andEdge-Skip-Connections-forAutomatic-Abdominal-Organ-Segmentation/Recurrent Feature Propagation andEdge Skip-Connections forAutomatic Abdominal Organ Segmentatio

研究方向：三维医学图像分割  
研究对象：腹部 CT 多器官分割  
基础网络：3D U-Net  
核心创新：Edge Detector、ESCs、RFP-Head  
训练方式：端到端联合训练  
数据集：BTCV、Pancreas-CT  

下面介绍论文的三个核心设计。
### 自动生成边缘标签
（Automatic Edge Label Generation）
假设原始 CT 图像为$X\in \mathbb{R}^{1\times H\times W\times D}$ ，人工标注的分割真值为$Y\in \{0,1,\ldots,C-1\}^{H\times W\times D}$ ，其中，$C$ 表示类别数量
传统分割网络只使用$Y$监督分割预测结果。而论文进一步从 $Y$ 中提取边缘标签：
$$
E^*=\operatorname{Canny}(Y)
$$
这里的 $E^*$就是边缘分支的 Ground Truth。

这是论文非常重要的一个设计：不需要医生额外勾画边缘，直接利用已有的分割真值生成边缘监督标签。

分割任务：判断一个体素属于哪个器官。边缘检测任务：判断器官与周围组织的交界位置。也就是不能只看一个局部体素，用边缘可以看到器官与周围组织的交界关系  
为什么需要边缘检测？对于边缘检测分支来说，真正重要的是肝脏与背景、肝脏与其他器官之间的<mark>交界区域</mark>。
多类别分割不能简单地把所有类别合并成一个二值前景后再做边缘检测，否则可能丢失不同器官之间的内部交界。  

### 网络中的边缘特征
![image-20261113002851968](<./Recurrent Feature Propagation andEdge Skip-Connections forAutomatic Abdominal Organ Segmentation/image-20261113002851968.png>)

从原有 Encoder 中取出两个不同层级的特征，经过卷积、上采样和特征合，构建一个独立的 Edge Detector。
第2、5层的特征图直接元素相加，<mark>经过333卷积形成边缘特征分支</mark>，<mark>这些卷积层怎么知道自己应该学习边缘?</mark> 使用边缘真值标签作为监督信号
$F_{\text{edge}}$ 包含了更丰富的特征信息，可以提供给 Decoder 进一步融合。

这里encoder里面 16 32 64 256是通道数，每个通道都代表一张特征图，让模型从不同维度学习到不同特征，通过池化和卷积下采样降低空间分辨率和增多通道数，上采样通过卷积转置学习特征恢复空间分辨率，unet中的跳跃连接就是把编码器中的浅层局部细节和解码器中深层的器官整体语义信息结合。


### 损失函数

代入默认参数：

$\boxed{ L_{\text{total}} = 1.0L_{\text{Dice1}} +1.0L_{\text{Dice2}} +1.0L_{\text{CE1}} +1.0L_{\text{CE2}} +1.0L_{\text{edge}} }$

边缘损失里的权重设置：
```python
num_pos = torch.sum(pos)  //pos: 边缘体素数
num_neg = torch.sum(neg)  //neg: 背景体素数

num_total = num_pos + num_neg

alpha = num_neg / num_total   //边缘按背景占比算权重
beta = 1.1 * num_pos / num_total //背景按边缘算权重

weights = alpha * pos + beta * neg 
```
