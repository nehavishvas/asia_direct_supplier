import axios from "axios";
import React, { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import "./Chatting.css";

let globalSocket = null;

export default function Chatting() {
  const userData = JSON.parse(localStorage.getItem("data123"));
  const userId = userData?.id;
  const token = localStorage.getItem("token");
  const [users, setUsers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [activeTab, setActiveTab] = useState("users");
  const [messageText, setMessageText] = useState("");
  const socketRef = useRef(null);
  const chatEndRef = useRef(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const selectedChatRef = useRef(null);
  useEffect(() => {
    selectedChatRef.current = selectedChat;
    if (selectedChat?.conversation_id && socketRef.current) {
      socketRef.current.emit("joinRoom", selectedChat.conversation_id);
      socketRef.current.emit("joinConversation", selectedChat.conversation_id);
    }
  }, [selectedChat]);

  const initiateChat = async () => {
    try {
      const response = await axios.post(
        `${process.env.REACT_APP_BASE_URL}chat/getInbox`,
        { receiver_id: userId, receiver_type: "supplier" },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        setUsers(response.data.inbox);
      }
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    if (!globalSocket) {
      globalSocket = io(process.env.REACT_APP_BASE_URLSOCKET);
    }
    socketRef.current = globalSocket;

    const handleReceive = (data) => {
      if (data.conversation_id === selectedChatRef.current?.conversation_id) {
        setMessages((prev) => {
          const exists = prev.some(
            (msg) =>
              (msg.message_id && data.message_id && msg.message_id === data.message_id) ||
              (msg.id && data.id && msg.id === data.id) ||
              (msg.tempId && data.tempId && msg.tempId === data.tempId) ||
              (msg.message === data.message && msg.sender_id === data.sender_id && !msg.message_id && data.message_id)
          );
          if (exists) {
            return prev.map((msg) => {
              if ((!msg.message_id && msg.message === data.message && msg.sender_id === data.sender_id) ||
                (msg.tempId && data.tempId && msg.tempId === data.tempId)) {
                return { ...msg, ...data };
              }
              return msg;
            });
          }
          return [...prev, data];
        });

        // Mark message read in background (non-blocking)
        if (data.message_id) {
          axios.post(
            `${process.env.REACT_APP_BASE_URL}chat/markAsRead`,
            {
              receiver_id: userId,
              message_id: data.message_id,
              conversation_id: data.conversation_id
            },
            {
              headers: { Authorization: `Bearer ${token}` }
            }
          ).catch((err) => console.log("Error marking single message read:", err));
        }

        axios.post(
          `${process.env.REACT_APP_BASE_URL}markMessagesRead`,
          {
            conversation_id: data.conversation_id,
            current_user_id: userId
          },
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        ).then(() => {
          initiateChat();
        }).catch((err) => {
          console.log("Error marking conversation messages read:", err);
          initiateChat();
        });
      } else {
        initiateChat();
      }
    };

    socketRef.current.off("receiveMessage");
    socketRef.current.on("receiveMessage", handleReceive);

    if (socketRef.current.connected && selectedChatRef.current?.conversation_id) {
      socketRef.current.emit("joinRoom", selectedChatRef.current.conversation_id);
      socketRef.current.emit("joinConversation", selectedChatRef.current.conversation_id);
    }

    const handleConnect = () => {
      console.log("Socket connected, joining room:", selectedChatRef.current?.conversation_id);
      if (selectedChatRef.current?.conversation_id) {
        socketRef.current.emit("joinRoom", selectedChatRef.current.conversation_id);
        socketRef.current.emit("joinConversation", selectedChatRef.current.conversation_id);
      }
    };

    socketRef.current.on("connect", handleConnect);

    return () => {
      if (socketRef.current) {
        socketRef.current.off("receiveMessage", handleReceive);
        socketRef.current.off("connect", handleConnect);
      }
    };
  }, []);

  const staffList = async () => {
    try {
      const response = await axios.get(
        `${process.env.REACT_APP_BASE_URL}staff-list`
      );
      if (response.data.success) {
        setStaff(response.data.data);
      }
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    initiateChat();
    staffList();
  }, []);

  const getMessages1 = async (chat) => {
    if (!chat) return;
    setSelectedChat(chat);
    setMessages([]);

    try {
      await axios.post(
        `${process.env.REACT_APP_BASE_URL}markMessagesRead`,
        {
          conversation_id: chat.conversation_id,
          current_user_id: userId
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
    } catch (error) {
      console.log("Error marking messages read on select:", error);
    }

    try {
      const res = await axios.post(
        `${process.env.REACT_APP_BASE_URL}chat/getMessages`,
        {
          conversation_id: chat.conversation_id,
          receiver_id: userId
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      if (res.data.success) {
        setMessages(res.data.messages);
      }
    } catch (error) {
      console.log(error);
    }

    initiateChat();
  };

  const startStaffChat = async (staffData) => {
    try {
      const res = await axios.post(
        `${process.env.REACT_APP_BASE_URL}chat/createConversation`,
        {
          sender_id: userId,
          receiver_id: staffData.id
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      if (res.data.success) {
        const conversation = {
          conversation_id: res.data.conversation_id,
          sender_id: staffData.id,
          sender_name: staffData.full_name
        };
        setSelectedChat(conversation);
        getMessages1(conversation);
      }
    } catch (error) {
      console.log(error);
    }
  };

  const sendMessage1 = async () => {
    if (!messageText.trim() || !selectedChat) return;

    const currentText = messageText;
    setMessageText(""); // Clear immediately to prevent double enter submissions!

    const otherUserId = Number(selectedChat.sender_id) === Number(userId)
      ? selectedChat.receiver_id
      : selectedChat.sender_id;

    const tempId = Math.random().toString();

    const newMessage = {
      sender_id: userId,
      sender_name: userData?.name || "You",
      message: currentText,
      conversation_id: selectedChat.conversation_id,
      receiver_id: otherUserId,
      tempId: tempId,
      created_at: new Date().toISOString()
    };

    setMessages(prev => [...prev, newMessage]);
    scrollToBottom();

    try {
      const res = await axios.post(
        `${process.env.REACT_APP_BASE_URL}chat/sendMessage`,
        {
          conversation_id: selectedChat.conversation_id,
          sender_id: userId,
          receiver_id: otherUserId,
          message: currentText,
          message_type: "text"
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      if (res.data.success) {
        const socketMsg = {
          ...newMessage,
          ...res.data.data
        };
        socketRef.current.emit("sendMessage", socketMsg);
        initiateChat();
      }
    } catch (error) {
      console.log(error);
    }
  };
  const formatTime = (timeStr) => {
    if (!timeStr) return "";
    if (/^\d{1,2}:\d{2}\s*(?:AM|PM)$/i.test(timeStr)) {
      return timeStr;
    }
    try {
      const date = new Date(timeStr);
      if (isNaN(date.getTime())) return timeStr;
      return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return timeStr;
    }
  };

  return (
    <div className="container-fluid p-4">
      <div className="row g-0 chat-container">
        {/* Left Sidebar */}
        <div className="col-lg-3 col-md-4 chat-sidebar">
          <div className="chat-sidebar-header">
            <h4 className="chat-sidebar-title" style={{ marginBottom: 0 }}>Chats</h4>
          </div>

          <div className="chat-list-wrapper custom-scrollbar">
            {users.map((chat) => {
              const unreadCount =
                chat.unread_count ??
                chat.unreadCount ??
                chat.unread ??
                chat.unread_messages_count ??
                chat.unread_messages ??
                0;
              const isActive = selectedChat?.conversation_id === chat.conversation_id;
              return (
                <div
                  key={chat.conversation_id}
                  className={`chat-item ${isActive ? "active" : ""}`}
                  onClick={() => getMessages1(chat)}
                >
                  <div className="d-flex align-items-center overflow-hidden" style={{ minWidth: 0, flexGrow: 1 }}>
                    <div className="avatar-circle">
                      {chat?.sender_name ? chat.sender_name.charAt(0).toUpperCase() : "?"}
                    </div>
                    <div className="chat-item-info">
                      <span className="chat-item-name">{chat?.sender_name}</span>
                      <span className="chat-item-msg">
                        {chat?.last_message || "Start conversation"}
                      </span>
                    </div>
                  </div>
                  {unreadCount > 0 && (
                    <span className="chat-unread-badge">{unreadCount}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Chat Area */}
        <div className="col-lg-9 col-md-8 chat-main-area">
          {/* Header */}
          {selectedChat && (
            <div className="chat-header">
              <div className="avatar-circle">
                {selectedChat.sender_name ? selectedChat.sender_name.charAt(0).toUpperCase() : "?"}
              </div>
              <div className="chat-header-info">
                <h5 className="chat-header-title">{selectedChat.sender_name}</h5>
                <span className="chat-header-status">Active Chat</span>
              </div>
            </div>
          )}

          {/* Chat Area */}
          <div className="chat-messages-body custom-scrollbar">
            {!selectedChat && (
              <div className="chat-empty-state">
                <i className="bi bi-chat-dots chat-empty-icon"></i>
                <p className="fs-5">Select a user to start chatting</p>
              </div>
            )}
            {selectedChat && messages.length === 0 && (
              <div className="chat-system-msg">
                Say hello to {selectedChat.sender_name}!
              </div>
            )}
            {selectedChat &&
              messages.map((msg) => {
                const isAdmin = Number(msg.sender_id) === Number(userId);
                const formattedTime = formatTime(msg.created_at);
                return (
                  <div
                    key={msg.message_id || msg.tempId || Math.random()}
                    className={`chat-message-row ${isAdmin ? "outgoing" : "incoming"}`}
                  >
                    <div className="chat-bubble">
                      <div className="chat-bubble-content">
                        <span className="chat-bubble-sender">
                          {isAdmin ? (msg.sender_name || userData?.name || "Supplier") : (msg.sender_name || selectedChat.sender_name)}
                        </span>
                        <div>{msg.message}</div>
                        {formattedTime && (
                          <span className="chat-bubble-time">{formattedTime}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            <div ref={chatEndRef} />
          </div>

          {/* Input Area */}
          {selectedChat && (
            <div className="chat-footer">
              <div className="chat-input-wrapper">
                <input
                  type="text"
                  className="chat-input-field"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendMessage1();
                  }}
                  placeholder="Type message..."
                />
                <button
                  className="chat-send-btn"
                  onClick={sendMessage1}
                  disabled={!messageText.trim()}
                >
                  <span>Send</span>
                  <i className="bi bi-send-fill" style={{ fontSize: "12px" }}></i>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
