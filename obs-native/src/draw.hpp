#pragma once
#include "state.hpp"
#include <objidl.h>
#include <gdiplus.h>
#include <shlwapi.h>
#include "skin.h"

extern "C" IMAGE_DOS_HEADER __ImageBase;
namespace fairy {
namespace gd=Gdiplus;
constexpr int width=1920,height=1080;
using Pixels=std::vector<uint32_t>;
constexpr uint32_t cyan=0xff71f5ee, white=0xfff6fbff, pale=0xffadd0e7, gold=0xffffda81;
struct Image {
    IStream* stream=nullptr;
    std::unique_ptr<gd::Bitmap> bmp;
    explicit Image(int id){
        auto module=reinterpret_cast<HMODULE>(&__ImageBase);
        auto r=FindResourceW(module,MAKEINTRESOURCEW(id),MAKEINTRESOURCEW(10));
        if(!r) return;
        auto ptr=static_cast<const BYTE*>(LockResource(LoadResource(module,r)));
        stream=SHCreateMemStream(ptr,SizeofResource(module,r));
        if(stream) bmp.reset(gd::Bitmap::FromStream(stream));
    }
    ~Image(){bmp.reset();if(stream) stream->Release();}
    bool ok(){return bmp&&bmp->GetLastStatus()==gd::Ok;}
};
struct Painter {
    Image plate{101},icons{102};
    Pixels base;
    Painter():base(width*height,0xff0d203a){
        gd::Bitmap target(width,height,width*4,PixelFormat32bppPARGB,(BYTE*)base.data());
        gd::Graphics g(&target);
        if(plate.ok()) g.DrawImage(plate.bmp.get(),0,0,width,height);
        // A hard, pixel-aligned aperture. No matte, rounded corners or watermark.
        for(int y=176;y<896;++y) std::fill_n(base.data()+width*y+164,1280,0u);
    }
    Pixels paint(const View &v) {
        Pixels out=base;
        gd::Bitmap surface(width,height,width*4,PixelFormat32bppPARGB,(BYTE*)out.data());
        gd::Graphics g(&surface);
        g.SetSmoothingMode(gd::SmoothingModeAntiAlias);
        g.SetTextRenderingHint(gd::TextRenderingHintAntiAliasGridFit);
        auto text=[&](S t,int x,int y,int w,int size,uint32_t color=white,bool center=false,bool numeric=false){
            if(t.empty()) t=L"—";
            for(auto& c:t) if(c<32) c=L' ';
            gd::SolidBrush brush(color);
            gd::Font font(numeric?L"Bahnschrift":L"Microsoft YaHei UI",(float)size,gd::FontStyleBold,gd::UnitPixel);
            gd::StringFormat fmt;
            fmt.SetFormatFlags(gd::StringFormatFlagsNoWrap);
            fmt.SetAlignment(center?gd::StringAlignmentCenter:gd::StringAlignmentNear);
            fmt.SetLineAlignment(gd::StringAlignmentCenter);
            fmt.SetTrimming(gd::StringTrimmingEllipsisCharacter);
            gd::RectF box((float)x,y-size*.88f,(float)w,1.76f*size);
            g.DrawString(t.c_str(),-1,&font,box,&fmt,&brush);
        };
        auto line=[&](int x,int y,int x2,int y2){gd::Pen pen(0x6168adcf);g.DrawLine(&pen,x,y,x2,y2);};
        auto label=[&](S name,int x,int w){text(name,x,61,w,22,pale);};
        for(int x:{258,588,905,1200}) line(x,52,x,127);
        label(v.status.empty()?L"任务状态":v.status,290,282);
        text(v.task,288,111,288,38);
        label(L"调查进度",616,263);
        text(v.total?num(v.done)+L" / "+num(v.total):L"—",616,112,175,v.total>=100?32:38,white,false,true);
        for(int i=0;i<5;i++){
            const int x=793+19*i;
            gd::Point pts[]={{x,96},{x+13,96},{x+6,127},{x-7,127}};
            gd::SolidBrush b(v.total&&v.done*5>=(i+1)*v.total?cyan:0xff354966);
            g.FillPolygon(&b,pts,4);
        }
        label(L"累计收益",937,239);text(v.gain,935,111,250,v.gain.size()>8?31:42,cyan);
        label(L"本场用时",1230,200);text(v.elapsed,1229,111,202,v.elapsed.size()>6?34:44,white,false,true);
        text(L"安全箱",24,229,120,23,white,true);
        for(int i=0;i<5;i++){
            int y=271+111*i;
            bool occupied=i<(int)v.loot.size();
            gd::Pen pen(occupied?0xff9a8c69:0xff446584,1.5f);
            gd::SolidBrush fill(0xff16263d);
            g.FillRectangle(&fill,42,y,84,84);g.DrawRectangle(&pen,42,y,84,84);
            if(occupied&&v.demoIcons&&HAS_LOOT&&icons.bmp)
                g.DrawImage(icons.bmp.get(),gd::Rect(53,y+11,62,62),0,i*62,62,62,gd::UnitPixel);
            else text(occupied?v.loot[i]:L"·",43,y+41,82,occupied?19:32,occupied?gold:pale,true);
        }
        text(v.total?std::to_wstring(v.loot.size())+L" / 5":L"—",24,844,120,31,cyan,true,true);
        line(244,950,244,1026);line(626,950,626,1026);
        text(L"当前委托",62,958,174,22,pale);text(v.ticket,61,1011,170,39,cyan);
        S q;
        for(size_t i=0;i<std::min<size_t>(v.queue.size(),3);i++){
            if(i)q+=v.queue.size()>2?L"  ›  ":L"   ›   ";
            q+=v.queue[i];
        }
        if(v.queue.size()>3) q+=L" …";
        text(L"等待队列"+(v.total?L"　·　"+std::to_wstring(v.queue.size())+L" 人":L""),299,958,313,22,pale);
        text(q,298,1011,312,v.queue.size()>2?28:34,cyan);
        text(L"互动说明",683,958,605,22,pale);text(v.help,682,1011,592,31);
        const auto badge=v.badge==L"数据异常"?0xffff8985:v.badge.starts_with(L"模拟")?gold:cyan;
        gd::Pen outline(badge,1.5f);g.DrawRectangle(&outline,1752,47,116,38);
        text(v.badge,1752,65,116,21,badge,true);
        if(v.lines.size()==1 && v.lines[0].size()>12){
            auto cut=v.lines[0].find_last_of(L"，。！ ",11);
            size_t n=cut==S::npos?12:cut+1;
            if(IS_HIGH_SURROGATE(v.lines[0][n-1])) --n;
            text(v.lines[0].substr(0,n),1485,569,392,28,white,true);
            text(v.lines[0].substr(n),1485,614,392,28,cyan,true);
        }else{
            if(!v.lines.empty())text(v.lines[0],1485,569,392,28,white,true);
            if(v.lines.size()>1)text(v.lines[1],1485,614,392,28,cyan,true);
        }
        auto journal=[&](S title,int y,const Strings &rows,int count){
            line(1490,y,1871,y);
            text(L"／ "+title,1486,y+37,370,22,0xff83dffc);
            if(rows.empty()) text(L"—",1490,y+85,350,22,pale);
            int start=std::max(0,(int)rows.size()-count);
            for(int i=start;i<(int)rows.size();++i){
                auto &row=rows[i];
                auto pos=row.find_first_of(L" \t　");
                int yy=y+85+(i-start)*42;
                if(pos<7 && pos+1<row.size()) {
                    text(row.substr(0,pos),1487,yy,91,21,count==2?cyan:pale);
                    text(row.substr(pos+1),1577,yy,300,22);
                } else text(row,1487,yy,387,22);
            }
        };
        journal(L"任务日志",657,v.log,3);
        journal(L"直播间弹幕",856,v.chat,2);
        return out;
    }
};
} // namespace fairy
