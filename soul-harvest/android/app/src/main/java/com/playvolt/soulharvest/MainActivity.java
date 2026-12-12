package com.playvolt.soulharvest;

import android.app.Activity;
import android.annotation.SuppressLint;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

public final class MainActivity extends Activity {
 private WebView web;
 private FrameLayout root;
 private LinearLayout offline;
 private final Map<Integer,Set<Integer>> keys=new HashMap<>();
 private final Map<Integer,float[]> axes=new HashMap<>();
 private int primary=-1;
 private boolean tv;
 private final String url="https://"+BuildConfig.GAME_HOST+"/";
 private boolean allowed(Uri u){return u!=null&&"https".equalsIgnoreCase(u.getScheme())&&BuildConfig.GAME_HOST.equalsIgnoreCase(u.getHost())&&u.getUserInfo()==null&&(u.getPort()==-1||u.getPort()==443);}
 @SuppressLint("SetJavaScriptEnabled")
 @Override public void onCreate(Bundle saved){
  super.onCreate(saved);
  tv=(getResources().getConfiguration().uiMode&Configuration.UI_MODE_TYPE_MASK)==Configuration.UI_MODE_TYPE_TELEVISION;
  if(tv)setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  immersive();
  root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(17,11,28));
  web=new WebView(this);web.setBackgroundColor(Color.rgb(17,11,28));web.setFocusableInTouchMode(true);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSupportZoom(false);s.setUserAgentString(s.getUserAgentString()+" PlayVolt/SoulHarvestAndroid");
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){return !allowed(req.getUrl());}
   @Override public boolean shouldOverrideUrlLoading(WebView v,String u){return !allowed(Uri.parse(u));}
   @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError e){if(req.isForMainFrame())showOffline();}
   @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse r){if(req.isForMainFrame()&&r.getStatusCode()>=400)showOffline();}
   @Override public void onPageFinished(WebView v,String u){if(!allowed(Uri.parse(u)))return;sendPad();v.evaluateJavascript("document.documentElement.classList.add('sh-native-android'"+(tv?",'sh-native-tv'":"")+")",null);}
  });
  root.addView(web,new FrameLayout.LayoutParams(-1,-1));
  offline=new LinearLayout(this);offline.setOrientation(LinearLayout.VERTICAL);offline.setGravity(Gravity.CENTER);offline.setBackgroundColor(Color.rgb(17,11,28));offline.setPadding(24,24,24,24);
  TextView text=new TextView(this);text.setText("Soul Harvest — check your internet connection");text.setTextColor(Color.WHITE);text.setTextSize(20);offline.addView(text);
  Button retry=new Button(this);retry.setText("Retry");retry.setOnClickListener(v->load());offline.addView(retry);offline.setVisibility(View.GONE);root.addView(offline,new FrameLayout.LayoutParams(-1,-1));
  setContentView(root);load();
 }
 private void load(){offline.setVisibility(View.GONE);web.loadUrl(url);web.requestFocus();}
 private void showOffline(){offline.setVisibility(View.VISIBLE);offline.getChildAt(1).requestFocus();}
 private void immersive(){getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE);}
 private boolean controller(InputEvent e){return (e.getSource()&InputDevice.SOURCE_GAMEPAD)==InputDevice.SOURCE_GAMEPAD||(e.getSource()&InputDevice.SOURCE_JOYSTICK)==InputDevice.SOURCE_JOYSTICK;}
 private int button(int code){switch(code){
  case KeyEvent.KEYCODE_BUTTON_A:return 0;case KeyEvent.KEYCODE_BUTTON_B:return 1;case KeyEvent.KEYCODE_BUTTON_X:return 2;case KeyEvent.KEYCODE_BUTTON_Y:return 3;
  case KeyEvent.KEYCODE_BUTTON_L1:return 4;case KeyEvent.KEYCODE_BUTTON_R1:return 5;case KeyEvent.KEYCODE_BUTTON_L2:return 6;case KeyEvent.KEYCODE_BUTTON_R2:return 7;
  case KeyEvent.KEYCODE_BUTTON_SELECT:return 8;case KeyEvent.KEYCODE_BUTTON_START:return 9;case KeyEvent.KEYCODE_BUTTON_THUMBL:return 10;case KeyEvent.KEYCODE_BUTTON_THUMBR:return 11;
  case KeyEvent.KEYCODE_DPAD_UP:return 12;case KeyEvent.KEYCODE_DPAD_DOWN:return 13;case KeyEvent.KEYCODE_DPAD_LEFT:return 14;case KeyEvent.KEYCODE_DPAD_RIGHT:return 15;default:return -1;
 }}
 @Override public boolean dispatchKeyEvent(KeyEvent e){
  if(web!=null&&offline.getVisibility()!=View.VISIBLE&&controller(e)){
   int b=button(e.getKeyCode());if(b>=0){primary=e.getDeviceId();Set<Integer> set=keys.computeIfAbsent(primary,k->new HashSet<>());if(e.getAction()==KeyEvent.ACTION_DOWN)set.add(b);else if(e.getAction()==KeyEvent.ACTION_UP)set.remove(b);sendPad();return true;}
  }
  return super.dispatchKeyEvent(e);
 }
 @Override public boolean onGenericMotionEvent(android.view.MotionEvent e){
  if(controller(e)&&e.getAction()==MotionEvent.ACTION_MOVE){primary=e.getDeviceId();axes.put(primary,new float[]{e.getAxisValue(MotionEvent.AXIS_X),e.getAxisValue(MotionEvent.AXIS_Y),e.getAxisValue(MotionEvent.AXIS_HAT_X),e.getAxisValue(MotionEvent.AXIS_HAT_Y),Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER),e.getAxisValue(MotionEvent.AXIS_BRAKE)),Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER),e.getAxisValue(MotionEvent.AXIS_GAS))});sendPad();return true;}
  return super.onGenericMotionEvent(e);
 }
 private void sendPad(){
  if(web==null)return;if(primary<0||InputDevice.getDevice(primary)==null){web.evaluateJavascript("window.__shNativePad=null",null);return;}
  Set<Integer> set=keys.getOrDefault(primary,new HashSet<>());float[] a=axes.getOrDefault(primary,new float[6]);
  StringBuilder j=new StringBuilder("window.__shNativePad={index:1000,connected:true,mapping:'standard',id:'Android gamepad',axes:[").append(a[0]).append(',').append(a[1]).append("],buttons:[");
  for(int i=0;i<17;i++){if(i>0)j.append(',');boolean down=set.contains(i)||(i==6&&a[4]>.5)||(i==7&&a[5]>.5)||(i==12&&a[3]<-.5)||(i==13&&a[3]>.5)||(i==14&&a[2]<-.5)||(i==15&&a[2]>.5);j.append("{pressed:").append(down).append(",value:").append(down?1:0).append('}');}
  web.evaluateJavascript(j.append("]}").toString(),null);
 }
 private void reset(){keys.clear();axes.clear();primary=-1;if(web!=null)web.evaluateJavascript("window.__shNativePad=null;window.dispatchEvent(new Event('blur'))",null);}
 @Override public void onWindowFocusChanged(boolean f){super.onWindowFocusChanged(f);if(f)immersive();else reset();}
 @Override protected void onPause(){reset();if(web!=null)web.onPause();super.onPause();}
 @Override protected void onResume(){super.onResume();immersive();if(web!=null)web.onResume();}
 @Override public void onBackPressed(){if(web!=null)web.evaluateJavascript("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}))",null);}
 @Override protected void onDestroy(){if(web!=null){web.stopLoading();web.destroy();web=null;}super.onDestroy();}
}
