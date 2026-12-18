#include "draw.hpp"
#include <mutex>
#include <thread>
#include <condition_variable>
#include <optional>

OBS_DECLARE_MODULE()
OBS_MODULE_AUTHOR("Fairy Live Kit")
MODULE_EXPORT const char *obs_module_description(void){return "Fairy 主持终端 · 原生透明叠加源";}

namespace fairy {
static ULONG_PTR token;
struct Source {
    std::mutex mutex;
    std::condition_variable signal;
    bool stop=false;
    unsigned revision=0;
    Config cfg;
    Pixels ready;
    gs_texture_t *texture=nullptr;
    std::thread worker;
    Source(obs_data_t *data){
        configure(data);
        worker=std::thread([this]{
            auto hr=CoInitializeEx(nullptr,COINIT_MULTITHREADED);
            try { run(); } catch(...) {blog(LOG_ERROR,"[Fairy] render worker stopped");}
            if(SUCCEEDED(hr)) CoUninitialize();
        });
    }
    ~Source(){
        {std::lock_guard lock(mutex);stop=true;}
        signal.notify_one();
        worker.join();
        obs_enter_graphics();
        if(texture) gs_texture_destroy(texture);
        obs_leave_graphics();
    }
    void configure(obs_data_t *d){
        Config c;
        c.mode=(int)obs_data_get_int(d,"mode");
        c.file=wide(obs_data_get_string(d,"file"));
        c.animate=obs_data_get_bool(d,"animate");
        if(c.mode==Manual){ c.manual=readFields(d); c.manual.badge=L"手动录入"; }
        {std::lock_guard lock(mutex);cfg=std::move(c);++revision;ready.clear();}
        signal.notify_one();
    }
    void run(){
        using namespace std::chrono_literals;
        Painter painter;
        std::unique_lock lock(mutex);
        while(!stop){
            auto id=revision;
            auto config=cfg;
            int seconds=0;
            std::optional<View> last;
            auto changed=[&]{return stop||id!=revision;};
            while(!changed()){
                lock.unlock();
                View v=config.view(seconds++);
                Pixels pixels;
                if(!last||v!=*last){pixels=painter.paint(v);last=std::move(v);}
                lock.lock();
                if(changed()) break;
                if(!pixels.empty()) ready.swap(pixels);
                if(config.mode==File||(config.mode==Demo&&config.animate))
                    signal.wait_for(lock,1s,changed);
                else signal.wait(lock,changed);
            }
        }
    }
    void render(gs_effect_t *effect){
        Pixels pixels;
        {std::lock_guard lock(mutex);pixels.swap(ready);}
        if(!pixels.empty()){
            auto bytes=reinterpret_cast<const uint8_t*>(pixels.data());
            if(!texture) texture=gs_texture_create(width,height,GS_BGRA,1,&bytes,GS_DYNAMIC);
            else gs_texture_set_image(texture,bytes,width*4,false);
        }
        if(!texture||!effect)return;
        gs_effect_set_texture(gs_effect_get_param_by_name(effect,"image"),texture);
        gs_draw_sprite(texture,0,width,height);
    }
};
static bool visibility(obs_properties_t *p,obs_property_t *,obs_data_t *d){
    auto mode=obs_data_get_int(d,"mode");
    obs_property_set_visible(obs_properties_get(p,"file"),mode==File);
    obs_property_set_visible(obs_properties_get(p,"animate"),mode==Demo);
    for(auto key:{"done","total"}) obs_property_set_visible(obs_properties_get(p,key),mode==Manual);
    for(auto &f:fields) obs_property_set_visible(obs_properties_get(p,f.id),mode==Manual);
    return true;
}
static obs_properties_t *properties(void*){
    auto p=obs_properties_create();
    auto list=obs_properties_add_list(p,"mode","数据来源",OBS_COMBO_TYPE_LIST,OBS_COMBO_FORMAT_INT);
    obs_property_list_add_int(list,"待机 · 不显示业务数据",Idle);
    obs_property_list_add_int(list,"模拟演示 · 示例数据",Demo);
    obs_property_list_add_int(list,"手动录入 · 来源属性",Manual);
    obs_property_list_add_int(list,"本地 JSON 快照 · 每秒读取",File);
    obs_properties_add_bool(p,"animate","循环演示开箱、撤离和结算");
    obs_properties_add_path(p,"file","数据文件",OBS_PATH_FILE,"JSON (*.json)",nullptr);
    obs_properties_add_int(p,"done","已完成",0,999,1);
    obs_properties_add_int(p,"total","目标总数",1,999,1);
    for(auto &f:fields) obs_properties_add_text(p,f.id,f.label,f.multi?OBS_TEXT_MULTILINE:OBS_TEXT_DEFAULT);
    obs_property_set_modified_callback(list,visibility);
    return p;
}
}
bool obs_module_load(void){
    using namespace fairy;
    Gdiplus::GdiplusStartupInput startup;
    if(Gdiplus::GdiplusStartup(&token,&startup,nullptr)!=Gdiplus::Ok) return false;
    static obs_source_info info{};
    info.id="fairy_host_terminal";info.type=OBS_SOURCE_TYPE_INPUT;info.output_flags=OBS_SOURCE_VIDEO;
    info.get_name=[](void*){return "Fairy 主持终端";};
    info.create=[](obs_data_t *d,obs_source_t*)->void*{
        try{return new Source(d);}catch(...){blog(LOG_ERROR,"[Fairy] create failed");return nullptr;}
    };
    info.destroy=[](void *p){delete static_cast<Source*>(p);};
    info.get_width=[](void*){return uint32_t(width);};
    info.get_height=[](void*){return uint32_t(height);};
    info.get_defaults=[](obs_data_t *d){ obs_data_set_default_int(d,"total",1); };
    info.get_properties=properties;
    info.update=[](void *p,obs_data_t *d){static_cast<Source*>(p)->configure(d);};
    info.video_render=[](void *p,gs_effect_t *e){static_cast<Source*>(p)->render(e);};
    obs_register_source(&info);
    return true;
}
void obs_module_unload(void){if(fairy::token) Gdiplus::GdiplusShutdown(fairy::token);}
