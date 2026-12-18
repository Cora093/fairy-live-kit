#include <obs-module.h>
#include <util/bmem.h>
#include <windows.h>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <vector>
#include <stdexcept>
#include "state.hpp"

namespace fs=std::filesystem;
constexpr int W=1920,H=1080;
using Frame=std::vector<uint32_t>;
static void check(bool ok,const char *desc){
    if(!ok)throw std::runtime_error(desc);
}
static Frame capture(obs_source_t *src){
    Frame result(W*H);
    obs_enter_graphics();
    auto rt=gs_texrender_create(GS_BGRA,GS_ZS_NONE);
    auto stage=gs_stagesurface_create(W,H,GS_BGRA);
    bool ok=false;
    if(rt&&stage&&gs_texrender_begin(rt,W,H)){
        vec4 clear{};
        gs_clear(GS_CLEAR_COLOR,&clear,1,0);
        gs_ortho(0,W,0,H,-100,100);
        gs_blend_state_push();
        gs_blend_function(GS_BLEND_ONE,GS_BLEND_INVSRCALPHA);
        obs_source_video_render(src);
        gs_blend_state_pop();
        gs_texrender_end(rt);
        gs_stage_texture(stage,gs_texrender_get_texture(rt));
        uint8_t* data=nullptr;uint32_t stride=0;
        if(gs_stagesurface_map(stage,&data,&stride)){
            for(int y=0;y<H;y++) memcpy(result.data()+W*y,data+stride*y,W*4);
            gs_stagesurface_unmap(stage);ok=true;
        }
    }
    gs_stagesurface_destroy(stage);
    gs_texrender_destroy(rt);
    obs_leave_graphics();
    check(ok,"D3D11 readback");
    return result;
}
Frame next(obs_source_t *s,const char *name,const Frame &prev={}){
    for(int k=0;k<45;++k){
        Sleep(85);
        auto frame=capture(s);
        if(frame==prev||!frame.front())continue;
        int inside=0,outside=0;
        for(int y=0;y<H;y++)for(int x=0;x<W;x++){
            uint32_t px=frame[y*W+x];
            if(x>=164&&x<1444&&y>=176&&y<896){if(px==0)++inside;}
            else if((px>>24)==255) ++outside;
        }
        std::ofstream f(std::string("build/")+name+".bgra",std::ios::binary);
        f.write((char*)frame.data(),frame.size()*4);
        std::cout<<name<<" transparent="<<inside<<" opaque="<<outside<<std::endl;
        check(inside==1280*720&&outside==W*H-1280*720,"alpha mismatch");
        return frame;
    }
    throw std::runtime_error(std::string("no updated frame: ")+name);
}
void verify(const std::string &root){
    std::cout<<"libobs "<<obs_get_version_string()<<std::endl;
    auto workspace=fs::current_path();
    // Use the stock shader search path. obs_add_data_path persists past shutdown.
    fs::current_path(fs::path(root)/"bin"/"64bit");
    obs_video_info v{};
    v.graphics_module="libobs-d3d11";
    v.fps_num=60;v.fps_den=1;
    v.base_width=v.output_width=W;v.base_height=v.output_height=H;
    v.output_format=VIDEO_FORMAT_BGRA;v.colorspace=VIDEO_CS_709;v.range=VIDEO_RANGE_FULL;
    int rc=obs_reset_video(&v);
    fs::current_path(workspace);
    check(rc==OBS_VIDEO_SUCCESS,"video init");
    obs_module_t *module=nullptr;
    std::string path=fs::absolute("dist/fairy-terminal/bin/64bit/fairy-terminal.dll").generic_string();
    check(obs_open_module(&module,path.c_str(),"build")==MODULE_SUCCESS,"open module");
    check(obs_init_module(module),"init module");
    auto source=obs_source_create("fairy_host_terminal","Offline test",nullptr,nullptr);
    check(source&&obs_source_get_width(source)==W&&obs_source_get_height(source)==H,"create source");
    auto props=obs_source_properties(source);
    auto cfg=obs_data_create();
    for(const char *key:{"mode","file","animate","gain","done","total","queue","ticket","chat","inventory","message","log"})
        check(obs_properties_get(props,key),"property registration");
    auto mode=[&](int m){
        obs_data_set_int(cfg,"mode",m);
        obs_properties_apply_settings(props,cfg);
        check(obs_property_visible(obs_properties_get(props,"file"))==(m==3),"file controls");
        check(obs_property_visible(obs_properties_get(props,"gain"))==(m==2),"manual controls");
        obs_source_update(source,cfg);
    };
    auto idle=next(source,"idle");
    mode(1);
    auto demo=next(source,"demo",idle);
    obs_data_set_int(cfg,"done",7);obs_data_set_int(cfg,"total",12);
    obs_data_set_string(cfg,"task","独立验证");
    obs_data_set_string(cfg,"queue","08，09，10，11");
    obs_data_set_string(cfg,"gain","2.36 M");
    obs_data_set_string(cfg,"log","第一条\n第二条\n第三条\n第四条");
    obs_data_set_string(cfg,"message","手动属性已更新。");
    mode(2);
    auto manual=next(source,"manual",demo);
    auto file=fs::absolute("build/test.json");
    fs::copy_file("example.json",file,fs::copy_options::overwrite_existing);
    auto parsed=fairy::snapshot(file.wstring());
    check(parsed.badge==L"模拟文件" && parsed.queue.size()==2 && parsed.loot.size()==5 &&
          parsed.log.size()==3 && parsed.done==3 && parsed.gain==L"1.28 M","file mapping");
    obs_data_set_string(cfg,"file",file.generic_string().c_str());mode(3);
    auto example=next(source,"file",manual);
    std::ofstream(file)<<R"({"simulated":false,"done":12,"total":14,"task":"验证用快照","gain":"123","log":"快照已变化"})";
    auto live=next(source,"snapshot",example);
    check(fairy::snapshot(file.wstring()).badge==L"本地快照","file marker");
    std::ofstream(file)<<R"({"done":3,"total":5})";
    auto invalid=next(source,"invalid",live);
    auto cleared=fairy::snapshot(file.wstring());
    check(cleared.badge==L"数据异常"&&cleared.task.empty()&&cleared.gain.empty()&&cleared.log.empty(),"clear invalid");
    fs::copy_file("example.json",file,fs::copy_options::overwrite_existing);
    check(next(source,"restored",invalid)==example,"snapshot recovery");
    obs_data_set_bool(cfg,"animate",true);mode(1);
    auto start=next(source,"animate",example);
    check(start==demo,"static and animated t=0");
    auto tick=next(source,"tick",start);
    mode(0);check(next(source,"reset",tick)==idle,"return to idle");
    obs_data_release(cfg);obs_properties_destroy(props);obs_source_release(source);obs_wait_for_destroy_queue();
}
int main(int argc,char**argv){
    if(argc!=2||!obs_startup("zh-CN",nullptr,nullptr))return 2;
    int result=0;
    try{verify(argv[1]);}
    catch(const std::exception &e){std::cout<<"FAIL: "<<e.what()<<std::endl;result=1;}
    obs_shutdown();
    std::cout<<"libobs outstanding allocations: "<<bnum_allocs()<<std::endl;
    if(!result)std::cout<<"PASS native libobs/D3D11 source test"<<std::endl;
    return result;
}
