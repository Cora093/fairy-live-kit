#pragma once
#include <obs-module.h>
#include <algorithm>
#include <array>
#include <sstream>
#include <fstream>
#include <filesystem>
#include <string>
#include <vector>
#include <windows.h>

namespace fairy {
using S = std::wstring;
using Strings = std::vector<S>;
enum Mode { Idle, Demo, Manual, File };
struct Field { const char *id, *label; bool multi=false; };
constexpr Field fields[] = {
    {"task","任务名称"}, {"status","执行状态 / 难度"}, {"gain","累计收益（含单位）"},
    {"elapsed","本场用时"}, {"ticket","当前委托号"}, {"queue","等待号码（逗号分隔）"},
    {"help","互动说明"}, {"message","Fairy 提示（最多两行）",true},
    {"inventory","安全箱（每行一件，最多五件）",true},
    {"log","任务日志（末三行）",true}, {"chat","弹幕（末两行）",true}
};
inline S wide(const char *v) {
    int n=MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,v,-1,nullptr,0);
    if(n<=1) return {};
    S result(n,0);
    MultiByteToWideChar(CP_UTF8,0,v,-1,result.data(),n);
    result.pop_back();
    return result;
}
inline Strings split(S v, bool queue=false) {
    if(queue) for(auto& c:v) if(c==L','||c==L'，'||c==L'、') c=L'\n';
    std::wistringstream in(v);
    Strings items;
    for(S t;std::getline(in,t);) {
        auto start=t.find_first_not_of(L"\t \r");
        if(start!=S::npos) items.push_back(t.substr(start,t.find_last_not_of(L"\t \r")-start+1));
    }
    return items;
}
inline S num(int n) { return (n<10?L"0":L"")+std::to_wstring(n); }
struct View {
    S badge=L"未接入",task,status,gain,elapsed,ticket,help;
    int done=0,total=0;
    Strings queue,lines,loot,log,chat;
    bool demoIcons=false;
    bool operator==(const View&) const = default;
};
inline View readFields(obs_data_t *data) {
    auto get=[&](const char *name){return wide(obs_data_get_string(data,name));};
    View v;
    v.task=get("task"); v.status=get("status"); v.gain=get("gain");
    v.elapsed=get("elapsed"); v.ticket=get("ticket"); v.help=get("help");
    v.done=(int)std::clamp(obs_data_get_int(data,"done"),0LL,999LL);
    v.total=(int)std::clamp(obs_data_get_int(data,"total"),0LL,999LL);
    v.queue=split(get("queue"),true); v.lines=split(get("message"));
    v.loot=split(get("inventory")); v.log=split(get("log")); v.chat=split(get("chat"));
    return v;
}
inline View error(const S &reason) {
    View v; v.badge=L"数据异常"; v.lines={reason,L"请检查来源设置。"}; return v;
}
inline View snapshot(const S &path) {
    if(path.size()<4 || path[1]!=L':' || (path[2]!=L'\\'&&path[2]!=L'/') ||
        GetDriveTypeW((path.substr(0,2)+L"\\").c_str())!=DRIVE_FIXED)
        return error(L"请选择本地 JSON 文件。");
    std::ifstream in(std::filesystem::path(path),std::ios::binary);
    if(!in) return error(L"无法读取数据文件。");
    std::string bytes(32769,0);
    in.read(bytes.data(),bytes.size()); bytes.resize(in.gcount());
    if(bytes.empty()||bytes.size()>32768||bytes.find('\0')!=std::string::npos)
        return error(L"数据为空或格式不符。");
    if(bytes.starts_with("\xef\xbb\xbf")) bytes.erase(0,3);
    std::unique_ptr<obs_data_t,decltype(&obs_data_release)> d(obs_data_create_from_json(bytes.c_str()),obs_data_release);
    if(!d) return error(L"JSON 解析失败。");
    auto check=[&](const char *key,obs_data_type type,bool optional=false){
        auto *item=obs_data_item_byname(d.get(),key);
        if(!item) return optional;
        bool ok=obs_data_item_gettype(item)==type &&
                (type!=OBS_DATA_NUMBER||obs_data_item_numtype(item)==OBS_DATA_NUM_INT);
        obs_data_item_release(&item);
        return ok;
    };
    if(!check("simulated",OBS_DATA_BOOLEAN)||!check("done",OBS_DATA_NUMBER)||!check("total",OBS_DATA_NUMBER))
        return error(L"请核对模拟标记和进度。");
    for(const auto &f:fields) if(!check(f.id,OBS_DATA_STRING,true)) return error(L"字段类型不正确。");
    auto done=obs_data_get_int(d.get(),"done"), total=obs_data_get_int(d.get(),"total");
    if(done<0||total<1||done>total||total>999) return error(L"调查进度无效。");
    View v=readFields(d.get());
    if(v.loot.size()>5) return error(L"安全箱超出五格。");
    v.badge=obs_data_get_bool(d.get(),"simulated")?L"模拟文件":L"本地快照";
    return v;
}
inline View demo(int seconds) {
    View v; v.badge=L"模拟数据";v.task=L"雅努斯幻境";v.status=L"正在执行　/　高危";
    v.done=3;v.total=5;v.gain=L"1.28 M";v.elapsed=L"18:"+num(42+seconds);
    v.ticket=L"05";v.queue={L"06",L"07"};v.help=L"发送「排队」加入队列";
    v.lines={L"主人，安全箱已满。",L"建议撤离。"};
    v.loot={L"01",L"02",L"03",L"04",L"05"};v.demoIcons=true;
    v.log={L"18:31  发现电子保险箱",L"18:38  安全箱已满",L"18:42  正在清点物资"};
    v.chat={L"06号　排队成功！",L"07号　这箱开得值。"};
    if(seconds>=6){
        v.lines={L"物资已清点。",L"正在前往撤离点。"};
        v.log.push_back(L"18:48  前往撤离点");
    }
    if(seconds>=12){
        v.done=4;v.gain=L"1.51 M";v.loot.clear();v.status=L"已撤离　/　高危";
        v.lines={L"本轮调查完成。",L"收益已入账。"};
        v.log.push_back(L"18:54  已安全撤离");
    }
    return v;
}
struct Config {
    int mode=Idle;
    S file;
    View manual;
    bool animate=false;
    View view(int t) const {
        if(mode==Demo) return demo(animate?t%18:0);
        if(mode==File) return snapshot(file);
        if(mode==Manual){
            if(!manual.total||manual.done>manual.total||manual.loot.size()>5) return error(L"请核对进度和安全箱。");
            return manual;
        }
        View v;v.lines={L"主人，主持终端已就绪。",L"请选择数据来源。"};return v;
    }
};
} // namespace fairy
