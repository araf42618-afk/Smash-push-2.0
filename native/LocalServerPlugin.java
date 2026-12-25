package com.shaperush.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.java_websocket.WebSocket;
import org.java_websocket.handshake.ClientHandshake;
import org.java_websocket.server.WebSocketServer;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Inet4Address;
import java.net.NetworkInterface;
import java.util.Collections;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name = "LocalServer")
public class LocalServerPlugin extends Plugin {
    private WebSocketServer server;
    private boolean running = false;
    private final Map<String, WebSocket> clients = new ConcurrentHashMap<>();

    @PluginMethod
    public void start(PluginCall call) {
        final int port = call.getInt("port", 8765);
        if (running) {
            call.resolve(info(port));
            return;
        }
        server = new WebSocketServer(new InetSocketAddress(port)) {
            private boolean started = false;

            @Override
            public void onStart() {
                started = true;
                running = true;
                call.resolve(info(port));
            }

            @Override
            public void onOpen(WebSocket conn, ClientHandshake handshake) {
                String id = UUID.randomUUID().toString();
                conn.setAttachment(id);
                clients.put(id, conn);
                notifyListeners("clientConnected", new JSObject().put("clientId", id));
            }

            @Override
            public void onMessage(WebSocket conn, String text) {
                try {
                    JSObject data = new JSObject(text);
                    data.put("clientId", (String) conn.getAttachment());
                    notifyListeners("clientMessage", data);
                } catch (Exception ignored) {
                }
            }

            @Override
            public void onClose(WebSocket conn, int code, String reason, boolean remote) {
                String id = conn.getAttachment();
                if (id == null) return;
                clients.remove(id);
                notifyListeners("clientDisconnected", new JSObject().put("clientId", id));
            }

            @Override
            public void onError(WebSocket conn, Exception ex) {
                if (conn == null && !started) call.reject("Server error: " + ex.getMessage());
            }
        };
        server.setReuseAddr(true);
        server.start();
    }

    @PluginMethod
    public void broadcast(PluginCall call) {
        String message = call.getString("message");
        for (WebSocket c : clients.values()) {
            if (c.isOpen()) c.send(message);
        }
        call.resolve();
    }

    @PluginMethod
    public void sendTo(PluginCall call) {
        String id = call.getString("clientId");
        WebSocket c = id == null ? null : clients.get(id);
        if (c != null && c.isOpen()) c.send(call.getString("message"));
        call.resolve();
    }

    private JSObject info(int port) {
        String ip = "192.168.43.1";
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                String name = n.getName();
                if (!(name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan"))) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) ip = a.getHostAddress();
                }
            }
        } catch (Exception ignored) {
        }
        return new JSObject().put("ip", ip).put("port", port);
    }
}
