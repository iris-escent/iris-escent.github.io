---
title: "VS Code Remote SSH 连接 WSL Ubuntu"
publishDate: "2026-09-02"
tags: ["环境配置"]
heroImage: { src: "./images/image-750.png", alt: "Tailscale 设备列表截图", inferSize: true }
draft: false
---

> 目标：通过本地 VS Code 直接连接远程服务器中的 WSL Ubuntu 环境。

(WSL 位于Windows后方，无法直接暴露SSH服务，需要先配置端口转发。) 

### 获取用户名和ip地址

`hostname -I`：ip地址
`whoami`：用户名

![WSL 中查看用户名和 IP 地址](./images/image-741.png)

SSH 地址格式是：用户名@ip地址 ，这里就是`ubuntu22@172.29.127.191`。WSL 内部 IP，只能用于服务器 Windows 内部访问，外部电脑不能直接连接该地址。

### 在wsl下安装ssh

```bash
sudo apt update
sudo apt install openssh-server
```

启动 SSH
```
sudo service ssh start # 启动
sudo systemctl status ssh  # 查看状态
```
![查看 SSH 服务状态](./images/image-742.png)

### 建立端口转发

外部只能访问Windows服务器 ，SSH 服务运行在 WSL，建立端口转发；打开管理员终端，

```powershell
netsh interface portproxy add v4tov4 `
listenport=2222 `
listenaddress=0.0.0.0 `
connectport=22 `
connectaddress=172.29.127.191
```
![配置 Windows 端口转发](./images/image-743.png)

开放防火墙，允许外部访问 2222 端口；

```powershell
New-NetFirewallRule -DisplayName "WSL SSH" -Direction Inbound -LocalPort 2222 -Protocol TCP -Action Allow
```

### 回到本机测试ssh连接

![本机 SSH 连接超时](./images/image-744.png)

直接ssh失败,出现`Connection timed out`。原因可能是服务器所在校园网开启了设备隔离，禁止客户端之间直接通信。因此改用虚拟局域网连接。

### 使用 Tailscale 建立虚拟网络

在本机和服务器安装Tailscale，下载链接：https://tailscale.com/download。
服务器和本地电脑登录同一个账号，得到两个虚拟ip地址，以后使用这两个ip进行ssh连接。

![Tailscale 中的设备和虚拟 IP](./images/image-750.png)

ping测试服务器地址能否连接成功；

![Ping 测试 Tailscale 虚拟 IP](./images/image-745.png)

### 配置 VS Code Remote SSH

vsc里安装Remote - SSH插件，打开ssh输入地址；

![VS Code Remote SSH 输入 SSH 地址](./images/image-746.png)

配置文件位置选择C:\Users\PC\.ssh\config;

连接选择linux环境,完成。

![选择远程 Linux 环境](./images/image-748.png)

在该环境中安装codex插件，即可开始食用。
